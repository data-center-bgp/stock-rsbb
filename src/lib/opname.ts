import type { AppSupabaseClient } from "@/lib/supabase/types";

export const NO_OPEN_SESSION =
  "Belum ada sesi stock opname yang berjalan di inventori ini. Buat sesi dulu di halaman Stock Opname.";

// Counting goes into the inventory's running session, which a person starts
// on the Stock Opname page (0016_open_sessions.sql: at most one per
// inventory). Counting never creates a session by itself.
export async function findOpenSession(supabase: AppSupabaseClient, idGudang: number) {
  const { data, error } = await supabase
    .from("opname_session")
    .select("id_opname_session, opname_date")
    .eq("id_gudang", idGudang)
    .eq("status", "in_progress")
    .maybeSingle();
  if (error) throw error;
  return data ? { id: data.id_opname_session as string, opname_date: data.opname_date as string } : null;
}
