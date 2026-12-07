"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getSession } from "@/lib/session";
import { todayInAppZone } from "@/lib/dates";

type Result = { ok: true } | { ok: false; error: string };

const OPEN_EXISTS = "Sudah ada sesi yang berjalan di inventori ini. Selesaikan dulu sebelum membuat atau membuka sesi lain.";

const NEEDS_0016 =
  "Database belum diperbarui: jalankan 0016_open_sessions.sql di Supabase SQL Editor, lalu coba lagi. (Satu inventori masih dibatasi satu sesi per hari.)";

const input = z.object({ id: z.uuid(), status: z.enum(["completed", "in_progress"]) });

/**
 * Finishes a session, or reopens a finished one. The database stamps who and
 * when, and refuses new counts in a completed session (0015). Row-level
 * security limits this to a master and the inventory's own staff.
 */
export async function setSessionStatus(args: unknown): Promise<Result> {
  const { supabase, profile } = await getSession();
  if (profile?.role !== "master" && profile?.role !== "staff")
    return { ok: false, error: "Hanya master dan staf inventori yang dapat mengubah status sesi." };
  const parsed = input.safeParse(args);
  if (!parsed.success) return { ok: false, error: "Permintaan tidak valid." };

  const { id, status } = parsed.data;
  // Only a session in the other status is updated, so a double click or a
  // stale page can't re-stamp it.
  const { data, error } = await supabase
    .from("opname_session")
    .update({ status })
    .eq("id_opname_session", id)
    .neq("status", status)
    .select("id_opname_session");
  // Reopening while another session of the inventory is running (0016).
  if (error) return { ok: false, error: error.code === "23505" ? OPEN_EXISTS : error.message };
  if (!data?.length)
    return { ok: false, error: "Sesi tidak ditemukan, statusnya sudah berubah, atau Anda tidak punya akses ke inventori ini." };

  revalidatePath("/stock-opname");
  revalidatePath(`/stock-opname/${id}`);
  return { ok: true };
}

/**
 * Starts a Stock Opname session for an inventory: a master in any, staff in
 * their own (row-level security). Counting then goes into it. An inventory can
 * have one running session at a time.
 */
export async function startOpnameSession(args: unknown): Promise<({ ok: true } & { id: string }) | { ok: false; error: string }> {
  const { supabase, user, profile } = await getSession();
  if (!user || (profile?.role !== "master" && profile?.role !== "staff"))
    return { ok: false, error: "Hanya master dan staf inventori yang dapat membuat sesi." };
  const parsed = z.object({ id_gudang: z.number().int().positive() }).safeParse(args);
  if (!parsed.success) return { ok: false, error: "Permintaan tidak valid." };

  const { data, error } = await supabase
    .from("opname_session")
    .insert({ id_gudang: parsed.data.id_gudang, opname_date: todayInAppZone(), created_by: user.id })
    .select("id_opname_session")
    .single();
  if (error) {
    if (error.code === "23505") {
      // Only a running session should block this. With none running, the old
      // one-session-per-day rule is still in the database (0016 not run).
      const { count } = await supabase
        .from("opname_session")
        .select("id_opname_session", { count: "exact", head: true })
        .eq("id_gudang", parsed.data.id_gudang)
        .eq("status", "in_progress");
      return { ok: false, error: count === 0 ? NEEDS_0016 : OPEN_EXISTS };
    }
    // Row-level security: not this person's inventory.
    if (error.code === "42501") return { ok: false, error: "Anda tidak punya akses ke inventori ini." };
    return { ok: false, error: error.message };
  }

  revalidatePath("/stock-opname");
  return { ok: true, id: data.id_opname_session as string };
}
