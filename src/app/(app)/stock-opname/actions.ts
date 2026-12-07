"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getSession } from "@/lib/session";

type Result = { ok: true } | { ok: false; error: string };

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
  if (error) return { ok: false, error: error.message };
  if (!data?.length)
    return { ok: false, error: "Sesi tidak ditemukan, statusnya sudah berubah, atau Anda tidak punya akses ke inventori ini." };

  revalidatePath("/stock-opname");
  revalidatePath(`/stock-opname/${id}`);
  return { ok: true };
}
