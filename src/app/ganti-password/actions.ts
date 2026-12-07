"use server";

import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { MUST_CHANGE_PASSWORD, validateNewPassword } from "@/lib/passwords";

type Result = { ok: true } | { ok: false; error: string };

/**
 * Sets the person's own password after a master's reset, and lifts the "must change" mark.
 * Both go in one admin call, so the password can't change without the mark being cleared.
 */
export async function changeFirstPassword(password: string, confirm: string): Promise<Result> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user?.email) return { ok: false, error: "Sesi Anda berakhir. Silakan masuk lagi." };
  if (user.app_metadata?.[MUST_CHANGE_PASSWORD] !== true) return { ok: false, error: "Password Anda tidak perlu diganti." };

  const invalid = validateNewPassword(password, confirm);
  if (invalid) return { ok: false, error: invalid };

  try {
    // The new password must differ from the one-time one: if it still signs in, it is the same.
    const probe = createSupabaseClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const same = await probe.auth.signInWithPassword({ email: user.email, password });
    if (!same.error) return { ok: false, error: "Password baru harus berbeda dari password sementara." };

    const { error } = await createAdminClient().auth.admin.updateUserById(user.id, {
      password,
      app_metadata: { [MUST_CHANGE_PASSWORD]: false },
    });
    if (error) {
      const weak = /weak|short|at least|characters/i.test(error.message);
      return { ok: false, error: weak ? "Password terlalu lemah. Gunakan kombinasi huruf dan angka." : `Gagal mengganti password: ${error.message}` };
    }
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Terjadi kesalahan." };
  }

  return { ok: true };
}
