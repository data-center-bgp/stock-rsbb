// Penyesuaian (stock adjustments that finance approves, 0018_adjustments.sql):
// the list, one request, and the numbers the pages show. RLS decides what
// each person sees: staff their own inventory's requests, everyone else all.

import { loadRecorders } from "@/lib/history";
import type { AppSupabaseClient } from "@/lib/supabase/types";
import type { UnitKind } from "@/lib/types";

export const ADJUSTMENT_PAGE_SIZE = 20;

export type AdjustmentStatus = "pending" | "approved" | "rejected" | "cancelled";

export const ADJUSTMENT_STATUS: Record<AdjustmentStatus, { label: string; className: string }> = {
  pending: { label: "Menunggu", className: "bg-amber-500/15 text-amber-700 dark:text-amber-400" },
  approved: { label: "Disetujui", className: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-400" },
  rejected: { label: "Ditolak", className: "bg-rose-500/12 text-rose-700 dark:text-rose-400" },
  cancelled: { label: "Dibatalkan", className: "bg-surface-muted text-muted" },
};

export type Adjustment = {
  id_adjustment: string;
  id_inventory: number;
  delta: number;
  reason: string;
  status: AdjustmentStatus;
  id_opname_session: string | null;
  submitted_by: string;
  submitted_at: string;
  decided_by: string | null;
  decided_at: string | null;
  decision_note: string | null;
  id_transaction: string | null;
  inventory: {
    id_gudang: number;
    current_qty: number;
    qr_token: string;
    item: { nama: string; satuan_jual: string };
    unit: { nama_gudang: string; kind: UnitKind };
    location: { nama_lokasi: string } | null;
  };
};

const COLUMNS = `id_adjustment, id_inventory, delta, reason, status, id_opname_session, submitted_by, submitted_at,
  decided_by, decided_at, decision_note, id_transaction`;
const INVENTORY = (inner: boolean) =>
  `inventory:id_inventory${inner ? "!inner" : ""}(id_gudang, current_qty, qr_token, item:id_barang(nama, satuan_jual), unit:id_gudang(nama_gudang, kind), location:id_lokasi(nama_lokasi))`;

export type AdjustmentFilters = { status: "" | AdjustmentStatus; unit: string; page: number };
export type AdjustmentSearchParams = Partial<Record<keyof AdjustmentFilters, string>>;

export function parseAdjustmentFilters(params: AdjustmentSearchParams): AdjustmentFilters {
  const page = Number(params.page);
  return {
    status: params.status && params.status in ADJUSTMENT_STATUS ? (params.status as AdjustmentStatus) : "",
    unit: /^\d+$/.test(params.unit ?? "") ? params.unit! : "",
    page: Number.isInteger(page) && page > 0 ? page : 1,
  };
}

export async function loadAdjustments(supabase: AppSupabaseClient, f: AdjustmentFilters) {
  const from = (f.page - 1) * ADJUSTMENT_PAGE_SIZE;
  let query = supabase
    .from("stock_adjustment")
    .select(`${COLUMNS}, ${INVENTORY(Boolean(f.unit))}`, { count: "exact" });
  if (f.status) query = query.eq("status", f.status);
  if (f.unit) query = query.eq("inventory.id_gudang", f.unit);

  let pendingQuery = supabase
    .from("stock_adjustment")
    .select(f.unit ? "id_adjustment, inventory:id_inventory!inner(id_gudang)" : "id_adjustment", { count: "exact", head: true })
    .eq("status", "pending");
  if (f.unit) pendingQuery = pendingQuery.eq("inventory.id_gudang", f.unit);

  const [{ data, count, error }, pending] = await Promise.all([
    query.order("submitted_at", { ascending: false }).order("id_adjustment").range(from, from + ADJUSTMENT_PAGE_SIZE - 1),
    pendingQuery,
  ]);
  const rows = (data ?? []) as unknown as Adjustment[];
  const names = await loadRecorders(
    supabase,
    rows.flatMap((r) => [r.submitted_by, r.decided_by].filter((id): id is string => !!id)),
  );
  return { rows, total: count ?? 0, pending: pending.count ?? 0, names, error };
}

export async function loadAdjustment(supabase: AppSupabaseClient, id: string) {
  const { data } = await supabase
    .from("stock_adjustment")
    .select(`${COLUMNS}, ${INVENTORY(false)}`)
    .eq("id_adjustment", id)
    .maybeSingle();
  const row = (data as unknown as Adjustment | null) ?? null;
  if (!row) return null;
  const names = await loadRecorders(supabase, [row.submitted_by, row.decided_by].filter((x): x is string => !!x));
  return { row, names };
}
