// Dashboard "Pergerakan Stok": what went in and out of each item over a period,
// from every kind of movement together, next to the stock it has now
// (0020_movement_summary.sql). RLS decides what each person sees.

import type { AppSupabaseClient } from "@/lib/supabase/types";

export const MOVEMENT_PAGE_SIZE = 25;

export const MOVEMENT_PERIODS = [
  { value: "3", label: "3 hari" },
  { value: "7", label: "7 hari" },
  { value: "14", label: "14 hari" },
  { value: "bulan", label: "Bulan ini" },
] as const;

export type MovementPeriod = (typeof MOVEMENT_PERIODS)[number]["value"];

export type MovementSearchParams = { periode?: string; unit?: string; q?: string; semua?: string; page?: string };

export type MovementFilters = {
  periode: MovementPeriod;
  /** First and last day of the period, YYYY-MM-DD, today included. */
  from: string;
  to: string;
  unit: string;
  q: string;
  /** Also list items that didn't move. */
  all: boolean;
  page: number;
};

/** `ymd` minus `days`, as YYYY-MM-DD (plain calendar arithmetic, no time zone). */
function minusDays(ymd: string, days: number) {
  const d = new Date(`${ymd}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - days);
  return d.toISOString().slice(0, 10);
}

/** 3, 7 and 14 days count today (so 3 days = today and the two before); the month is the calendar month so far. */
export function movementRange(periode: MovementPeriod, today: string) {
  const from = periode === "bulan" ? `${today.slice(0, 8)}01` : minusDays(today, Number(periode) - 1);
  return { from, to: today };
}

export function parseMovementFilters(params: MovementSearchParams, today: string): MovementFilters {
  const periode = MOVEMENT_PERIODS.some((p) => p.value === params.periode) ? (params.periode as MovementPeriod) : "7";
  const page = Number(params.page);
  return {
    periode,
    ...movementRange(periode, today),
    unit: /^\d+$/.test(params.unit ?? "") ? params.unit! : "",
    q: (params.q ?? "").trim().slice(0, 100),
    all: params.semua === "1",
    page: Number.isInteger(page) && page > 0 ? page : 1,
  };
}

export type MovementRow = {
  id_inventory: number;
  id_gudang: number;
  item_nama: string;
  satuan_jual: string;
  nama_gudang: string | null;
  nama_lokasi: string | null;
  current_qty: number;
  mutasi_plus: number;
  mutasi_minus: number;
  opname_plus: number;
  opname_minus: number;
  adjust_plus: number;
  adjust_minus: number;
  total_count: number;
};

/** All plus and all minus of a row, the three kinds together. */
export function movementTotals(r: MovementRow) {
  const plus = r.mutasi_plus + r.opname_plus + r.adjust_plus;
  const minus = r.mutasi_minus + r.opname_minus + r.adjust_minus;
  return { plus, minus, net: plus - minus };
}

export async function loadMovement(supabase: AppSupabaseClient, f: MovementFilters) {
  const { data, error } = await supabase.rpc("movement_summary", {
    p_from: f.from,
    p_to: f.to,
    p_gudang: f.unit ? Number(f.unit) : null,
    p_search: f.q || null,
    p_only_moved: !f.all,
    p_limit: MOVEMENT_PAGE_SIZE,
    p_offset: (f.page - 1) * MOVEMENT_PAGE_SIZE,
  });
  // bigint columns come back as numbers (PostgREST JSON), well within range.
  const rows = (data ?? []) as MovementRow[];
  return { rows, total: rows[0]?.total_count ?? 0, error };
}
