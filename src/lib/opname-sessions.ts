// Stock Opname sessions for the Stock Opname page: the list with totals per
// session, and one session's counts and uncounted items. Reads the views from
// 0015_opname_sessions.sql; their RLS decides what each person sees.

import { loadRecorders } from "@/lib/history";
import type { AppSupabaseClient } from "@/lib/supabase/types";
import type { OpnameSessionStatus, UnitKind } from "@/lib/types";

export const SESSION_PAGE_SIZE = 20;
export const COUNT_PAGE_SIZE = 50;

export type SessionSummary = {
  id_opname_session: string;
  id_gudang: number;
  nama_gudang: string;
  kind: UnitKind;
  opname_date: string; // YYYY-MM-DD
  status: OpnameSessionStatus;
  created_by: string;
  created_at: string;
  completed_at: string | null;
  completed_by: string | null;
  counts: number; // hitungan, recounts included
  items_counted: number; // distinct items
  items_with_selisih: number; // by each item's latest count
  net_selisih: number;
  items_total: number; // items the inventory holds now
};

export type SessionFilters = {
  status: "" | OpnameSessionStatus;
  unit: string;
  from: string;
  to: string;
  page: number;
};

export type SessionSearchParams = Partial<Record<keyof SessionFilters, string>>;

const isDate = (v: string | undefined) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : "");

export function parseSessionFilters(params: SessionSearchParams): SessionFilters {
  const page = Number(params.page);
  return {
    status: params.status === "in_progress" || params.status === "completed" ? params.status : "",
    unit: /^\d+$/.test(params.unit ?? "") ? params.unit! : "",
    from: isDate(params.from),
    to: isDate(params.to),
    page: Number.isInteger(page) && page > 0 ? page : 1,
  };
}

export type SessionList = {
  sessions: SessionSummary[];
  total: number;
  names: Record<string, string>; // user id → name (or email)
  /** Sessions still in progress / completed under the inventory filter alone. */
  inProgress: number;
  completed: number;
  error: { message: string; code?: string } | null;
};

export async function loadSessions(supabase: AppSupabaseClient, f: SessionFilters): Promise<SessionList> {
  const from = (f.page - 1) * SESSION_PAGE_SIZE;
  let query = supabase.from("opname_session_summary").select("*", { count: "exact" });
  if (f.status) query = query.eq("status", f.status);
  if (f.unit) query = query.eq("id_gudang", f.unit);
  if (f.from) query = query.gte("opname_date", f.from);
  if (f.to) query = query.lte("opname_date", f.to);

  const countStatus = (status: OpnameSessionStatus) => {
    let q = supabase.from("opname_session_summary").select("id_opname_session", { count: "exact", head: true }).eq("status", status);
    if (f.unit) q = q.eq("id_gudang", f.unit);
    return q;
  };

  const [{ data, count, error }, inProgress, completed] = await Promise.all([
    query
      .order("opname_date", { ascending: false })
      .order("created_at", { ascending: false })
      .range(from, from + SESSION_PAGE_SIZE - 1),
    countStatus("in_progress"),
    countStatus("completed"),
  ]);

  const sessions = (data ?? []) as SessionSummary[];
  const names = await loadRecorders(
    supabase,
    sessions.flatMap((s) => [s.created_by, s.completed_by].filter((id): id is string => !!id)),
  );
  return { sessions, total: count ?? 0, names, inProgress: inProgress.count ?? 0, completed: completed.count ?? 0, error };
}

export async function loadSession(supabase: AppSupabaseClient, id: string) {
  const { data } = await supabase.from("opname_session_summary").select("*").eq("id_opname_session", id).maybeSingle();
  return (data as SessionSummary | null) ?? null;
}

export type CountRow = {
  id_opname_count: string;
  id_inventory: number;
  system_qty_snapshot: number;
  counted_qty: number;
  selisih: number;
  created_by: string;
  created_at: string;
  inventory: {
    item: { nama: string; satuan_jual: string };
    location: { nama_lokasi: string } | null;
  };
};

export type UncountedRow = {
  id_inventory: number;
  item_nama: string;
  satuan_jual: string;
  nama_lokasi: string | null;
  current_qty: number;
};

// A LIKE pattern matching the typed text literally, wildcards included.
const contains = (q: string) => `%${q.replace(/[\\%_]/g, "\\$&")}%`;

export type DetailFilters = { tab: "hitungan" | "belum"; q: string; selisih: boolean; page: number };

export function parseDetailFilters(params: Partial<Record<"tab" | "q" | "selisih" | "page", string>>): DetailFilters {
  const page = Number(params.page);
  return {
    tab: params.tab === "belum" ? "belum" : "hitungan",
    q: (params.q ?? "").trim().slice(0, 100),
    selisih: params.selisih === "ada",
    page: Number.isInteger(page) && page > 0 ? page : 1,
  };
}

export async function loadCounts(supabase: AppSupabaseClient, id: string, f: DetailFilters) {
  const from = (f.page - 1) * COUNT_PAGE_SIZE;
  const search = f.q.length > 0;
  // !inner only when searching: it turns the item-name filter into a row filter.
  const select = `id_opname_count, id_inventory, system_qty_snapshot, counted_qty, selisih, created_by, created_at,
    inventory:id_inventory${search ? "!inner" : ""}(item:id_barang${search ? "!inner" : ""}(nama, satuan_jual), location:id_lokasi(nama_lokasi))`;
  let query = supabase.from("opname_count").select(select, { count: "exact" }).eq("id_opname_session", id);
  if (f.selisih) query = query.neq("selisih", 0);
  if (search) query = query.ilike("inventory.item.nama", contains(f.q));

  const { data, count, error } = await query
    .order("created_at", { ascending: false })
    .order("id_opname_count")
    .range(from, from + COUNT_PAGE_SIZE - 1);
  const rows = (data ?? []) as unknown as CountRow[];
  return { rows, total: count ?? 0, names: await loadRecorders(supabase, rows.map((r) => r.created_by)), error };
}

export async function loadUncounted(supabase: AppSupabaseClient, id: string, f: DetailFilters) {
  const from = (f.page - 1) * COUNT_PAGE_SIZE;
  let query = supabase
    .from("opname_uncounted")
    .select("id_inventory, item_nama, satuan_jual, nama_lokasi, current_qty", { count: "exact" })
    .eq("id_opname_session", id);
  if (f.q) query = query.ilike("item_nama", contains(f.q));
  const { data, count, error } = await query.order("item_nama").order("id_inventory").range(from, from + COUNT_PAGE_SIZE - 1);
  return { rows: (data ?? []) as UncountedRow[], total: count ?? 0, error };
}
