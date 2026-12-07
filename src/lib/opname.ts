import type { AppSupabaseClient } from "@/lib/supabase/types";
import { todayInAppZone } from "@/lib/dates";

// One opname session per unit per day (see the unique constraint in
// 0001_init.sql). Reuses today's session if a supervisor/staff already
// started one, otherwise starts it. The session's creator is whoever counted
// first: an existing session is looked up, never rewritten.
//
// Requires connectivity — offline-first bootstrap of a brand-new session
// isn't handled yet (TODO), so start today's session at least once while
// online before counting offline.
export async function ensureOpnameSession(
  supabase: AppSupabaseClient,
  idGudang: number,
  userId: string,
) {
  const today = todayInAppZone();

  const find = async () => {
    const { data, error } = await supabase
      .from("opname_session")
      .select("id_opname_session")
      .eq("id_gudang", idGudang)
      .eq("opname_date", today)
      .maybeSingle();
    if (error) throw error;
    return data ? (data.id_opname_session as string) : null;
  };

  const existing = await find();
  if (existing) return existing;

  const { data, error } = await supabase
    .from("opname_session")
    .insert({ id_gudang: idGudang, opname_date: today, created_by: userId })
    .select("id_opname_session")
    .single();
  if (!error) return data.id_opname_session as string;

  // Someone else started today's session between the lookup and the insert.
  if (error.code === "23505") {
    const raced = await find();
    if (raced) return raced;
  }
  throw error;
}
