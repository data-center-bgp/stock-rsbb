"use server";

import { revalidatePath } from "next/cache";
import { getSession } from "@/lib/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { MUST_CHANGE_PASSWORD, generateOneTimePassword, normalizeEmail } from "@/lib/passwords";

type Result<T = object> = ({ ok: true } & T) | { ok: false; error: string };

// The database can't police these: they go through the service role. So every action here
// checks, on the server, that the caller is a master and that the target is someone else.
async function requireMasterFor(userId: string): Promise<Result<{ callerId: string }>> {
  const { user, profile } = await getSession();
  if (!user || profile?.role !== "master") return { ok: false, error: "Hanya master yang dapat mengelola akun pengguna." };
  if (user.id === userId) return { ok: false, error: "Akun Anda sendiri tidak bisa diubah dari sini." };
  return { ok: true, callerId: user.id };
}

async function targetExists(admin: ReturnType<typeof createAdminClient>, userId: string) {
  const { data } = await admin.from("profiles").select("id").eq("id", userId).maybeSingle();
  return Boolean(data);
}

/** Changes the address a person signs in with. Takes effect at once, without a confirmation email. */
export async function changeUserEmail(userId: string, newEmail: string): Promise<Result<{ email: string }>> {
  const guard = await requireMasterFor(userId);
  if (!guard.ok) return guard;

  const email = normalizeEmail(newEmail);
  if (!email) return { ok: false, error: "Alamat email tidak valid." };

  try {
    const admin = createAdminClient();
    if (!(await targetExists(admin, userId))) return { ok: false, error: "Pengguna tidak ditemukan." };

    const { error } = await admin.auth.admin.updateUserById(userId, { email, email_confirm: true });
    if (error) {
      const taken = error.code === "email_exists" || /already|registered|exists/i.test(error.message);
      return { ok: false, error: taken ? "Email itu sudah dipakai akun lain." : `Gagal mengubah email: ${error.message}` };
    }

    // The app shows the copy kept in profiles.
    const { error: profileError } = await admin.from("profiles").update({ email }).eq("id", userId);
    if (profileError) return { ok: false, error: `Email login sudah berubah, tapi daftar pengguna gagal diperbarui: ${profileError.message}` };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Terjadi kesalahan." };
  }

  revalidatePath("/users");
  return { ok: true, email };
}

/**
 * Replaces the password with a one-time one and requires a new password at the next sign-in.
 * The password is returned once, for the master to hand over; it is not stored anywhere readable.
 */
export async function resetUserPassword(userId: string): Promise<Result<{ password: string }>> {
  const guard = await requireMasterFor(userId);
  if (!guard.ok) return guard;

  const password = generateOneTimePassword();
  try {
    const admin = createAdminClient();
    if (!(await targetExists(admin, userId))) return { ok: false, error: "Pengguna tidak ditemukan." };

    const { error } = await admin.auth.admin.updateUserById(userId, {
      password,
      app_metadata: { [MUST_CHANGE_PASSWORD]: true },
    });
    if (error) return { ok: false, error: `Gagal mereset password: ${error.message}` };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Terjadi kesalahan." };
  }

  return { ok: true, password };
}

const ROLES = ["staff", "manager", "finance", "master"] as const;

/** The auth user with this email (the auth is shared with other apps), or null. */
async function findAuthUserByEmail(admin: ReturnType<typeof createAdminClient>, email: string) {
  const perPage = 1000;
  for (let page = 1; page <= 50; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage });
    if (error) throw new Error(error.message);
    const found = data.users.find((u) => u.email?.toLowerCase() === email);
    if (found) return found;
    if (data.users.length < perPage) return null;
  }
  return null;
}

type Created =
  | { ok: true; existing: false; email: string; fullName: string; password: string }
  | { ok: true; existing: true; email: string; fullName: string }
  | { ok: false; error: string };

/**
 * Adds a person to the app: a login plus its profile (name, role, inventory).
 * - New email: creates the login with a one-time password, returned once for the master to hand
 *   over; the person has to choose their own password when they first sign in.
 * - Email that already has a login (the auth is shared with other apps): only the profile is
 *   added. Their password is left alone, so they sign in with the one they already have.
 */
export async function createUser(input: {
  fullName: string;
  email: string;
  role: string;
  unitId: number | null;
}): Promise<Created> {
  const { user, profile } = await getSession();
  if (!user || profile?.role !== "master") return { ok: false, error: "Hanya master yang dapat membuat akun pengguna." };

  const fullName = input.fullName.trim();
  if (!fullName) return { ok: false, error: "Nama lengkap wajib diisi." };
  const email = normalizeEmail(input.email);
  if (!email) return { ok: false, error: "Alamat email tidak valid." };
  const role = ROLES.find((r) => r === input.role);
  if (!role) return { ok: false, error: "Pilih peran." };
  const unitId = role === "staff" ? input.unitId : null;
  if (role === "staff" && !unitId) return { ok: false, error: "Staf harus diberi inventori." };

  const password = generateOneTimePassword();
  let createdId: string | null = null;
  try {
    const admin = createAdminClient();
    const { data, error } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      app_metadata: { [MUST_CHANGE_PASSWORD]: true },
    });
    if (error || !data.user) {
      const taken = error?.code === "email_exists" || /already|registered|exists/i.test(error?.message ?? "");
      if (!taken) return { ok: false, error: `Gagal membuat akun: ${error?.message ?? "tidak diketahui"}` };

      // The email already has a login: add only the profile, and don't touch their password.
      const existing = await findAuthUserByEmail(admin, email);
      if (!existing) return { ok: false, error: "Email itu sudah dipakai, tetapi akunnya tidak ditemukan. Coba lagi." };
      if (await targetExists(admin, existing.id)) {
        return { ok: false, error: "Pengguna dengan email itu sudah ada di daftar. Atur peran dan inventorinya di barisnya." };
      }
      const { error: profileError } = await admin
        .from("profiles")
        .insert({ id: existing.id, email, full_name: fullName, role, id_gudang: unitId });
      if (profileError) return { ok: false, error: `Gagal menyimpan profil: ${profileError.message}` };
      revalidatePath("/users");
      return { ok: true, existing: true, email, fullName };
    }
    createdId = data.user.id;

    const { error: profileError } = await admin
      .from("profiles")
      .insert({ id: createdId, email, full_name: fullName, role, id_gudang: unitId });
    if (profileError) {
      // Don't leave a login behind that has no profile.
      await admin.auth.admin.deleteUser(createdId);
      return { ok: false, error: `Gagal menyimpan profil: ${profileError.message}` };
    }
  } catch (e) {
    if (createdId) await createAdminClient().auth.admin.deleteUser(createdId).catch(() => {});
    return { ok: false, error: e instanceof Error ? e.message : "Terjadi kesalahan." };
  }

  revalidatePath("/users");
  return { ok: true, existing: false, email, fullName, password };
}
