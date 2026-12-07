import Link from "next/link";
import { formatDate } from "@/lib/dates";
import {
  MOVEMENT_PAGE_SIZE,
  MOVEMENT_PERIODS,
  movementTotals,
  type MovementFilters,
  type MovementRow,
  type MovementSearchParams,
} from "@/lib/movement";
import { Pagination } from "@/components/Pagination";
import { SearchIcon } from "@/components/icons";
import { Alert, cardClass, fieldClass } from "@/components/ui";

const numberFormat = new Intl.NumberFormat("id-ID");
const plusClass = "text-emerald-700 dark:text-emerald-400";
const minusClass = "text-rose-700 dark:text-rose-400";

function href(params: MovementSearchParams, changes: MovementSearchParams) {
  const next = new URLSearchParams(
    Object.entries({ ...params, ...changes }).filter((e): e is [string, string] => typeof e[1] === "string" && e[1] !== ""),
  );
  const qs = next.toString();
  return qs ? `/dashboard?${qs}` : "/dashboard";
}

/** "+3 −1" for one kind of movement, or null when it didn't happen. */
function part(label: string, plus: number, minus: number) {
  if (!plus && !minus) return null;
  return (
    <span key={label} className="whitespace-nowrap">
      {label}{" "}
      {plus > 0 && <span className={plusClass}>+{numberFormat.format(plus)}</span>}
      {plus > 0 && minus > 0 && " "}
      {minus > 0 && <span className={minusClass}>−{numberFormat.format(minus)}</span>}
    </span>
  );
}

// Dashboard table: each item, what went in (+) and out (−) over the chosen
// period from every kind of movement together, and the stock it has now.
export function MovementTable({
  params,
  filters,
  rows,
  total,
  error,
  units,
}: {
  params: MovementSearchParams;
  filters: MovementFilters;
  rows: MovementRow[];
  total: number;
  error: { code?: string; message: string } | null;
  units: { id_gudang: number; nama_gudang: string }[];
}) {
  const period = MOVEMENT_PERIODS.find((p) => p.value === filters.periode)!;
  return (
    <section className={`${cardClass} mt-6`}>
      <div className="flex flex-wrap items-start justify-between gap-4 p-5 pb-4">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">Pergerakan Stok</h2>
          <p className="mt-1 text-sm text-muted">
            Barang masuk (+) dan keluar (−) dari semua mutasi, stock opname, dan penyesuaian,{" "}
            {formatDate(filters.from)} – {formatDate(filters.to)}.
          </p>
        </div>
        <div className="grid grid-flow-col gap-1 rounded-xl bg-surface-muted p-1" role="group" aria-label="Periode">
          {MOVEMENT_PERIODS.map((p) => (
            <Link
              key={p.value}
              href={href(params, { periode: p.value, page: "" })}
              aria-current={filters.periode === p.value ? "true" : undefined}
              className={`rounded-lg px-3.5 py-1.5 text-center text-sm font-medium transition-colors ${
                filters.periode === p.value ? "bg-surface text-foreground shadow-sm" : "text-muted hover:text-foreground"
              }`}
            >
              {p.label}
            </Link>
          ))}
        </div>
      </div>

      <form action="/dashboard" className="flex flex-wrap items-center gap-2 border-t border-border px-5 py-3">
        <input type="hidden" name="periode" value={filters.periode} />
        <div className="relative">
          <SearchIcon className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <input
            type="search"
            name="q"
            defaultValue={filters.q}
            placeholder="Cari nama item..."
            aria-label="Cari nama item"
            className={`${fieldClass} h-10 w-56 pl-9 pr-3`}
          />
        </div>
        {units.length > 1 && (
          <select name="unit" defaultValue={filters.unit} aria-label="Inventori" className={`${fieldClass} h-10 cursor-pointer pl-3 pr-8`}>
            <option value="">Semua inventori</option>
            {units.map((u) => (
              <option key={u.id_gudang} value={u.id_gudang}>
                {u.nama_gudang}
              </option>
            ))}
          </select>
        )}
        <label className="flex h-10 cursor-pointer items-center gap-2 px-1 text-sm">
          <input type="checkbox" name="semua" value="1" defaultChecked={filters.all} className="size-4 accent-primary" />
          Tampilkan item tanpa mutasi
        </label>
        <button type="submit" className="h-10 rounded-xl border border-border bg-surface px-4 text-sm font-medium hover:bg-surface-muted">
          Terapkan
        </button>
      </form>

      {error && (
        <div className="px-5 pb-4">
          {error.code === "PGRST202" ? (
            <Alert tone="warning">
              Tabel ini belum tersedia di database. Jalankan <code>0020_movement_summary.sql</code> di Supabase SQL Editor, lalu muat ulang halaman ini.
            </Alert>
          ) : (
            <Alert tone="danger">Gagal memuat pergerakan stok: {error.message}</Alert>
          )}
        </div>
      )}

      <div className="overflow-x-auto border-t border-border">
        <table className="w-full text-left text-sm">
          <thead className="bg-surface-muted text-xs text-muted">
            <tr>
              <th className="px-5 py-2.5 font-medium">Item</th>
              <th className="px-3 py-2.5 font-medium">Mutasi ({period.label.toLowerCase()})</th>
              <th className="px-5 py-2.5 text-right font-medium">Stok saat ini</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const t = movementTotals(r);
              const moved = t.plus > 0 || t.minus > 0;
              const breakdown = [
                part("Mutasi", r.mutasi_plus, r.mutasi_minus),
                part("Opname", r.opname_plus, r.opname_minus),
                part("Penyesuaian", r.adjust_plus, r.adjust_minus),
              ].filter(Boolean);
              return (
                <tr key={r.id_inventory} className="border-t border-border align-top">
                  <td className="px-5 py-3">
                    <Link href={`/riwayat?inv=${r.id_inventory}`} className="font-medium hover:text-primary hover:underline">
                      {r.item_nama}
                    </Link>
                    <span className="block text-xs text-muted">
                      {r.nama_lokasi ? `${r.nama_lokasi} · ` : ""}
                      {r.nama_gudang}
                    </span>
                  </td>
                  <td className="px-3 py-3">
                    {moved ? (
                      <>
                        <span className="whitespace-nowrap tabular-nums">
                          <span className={`font-semibold ${plusClass}`}>+{numberFormat.format(t.plus)}</span>
                          <span className="mx-2 text-muted">/</span>
                          <span className={`font-semibold ${minusClass}`}>−{numberFormat.format(t.minus)}</span>
                          <span className="ml-3 text-xs text-muted">
                            bersih {t.net > 0 ? "+" : t.net < 0 ? "−" : ""}
                            {numberFormat.format(Math.abs(t.net))}
                          </span>
                        </span>
                        <span className="mt-0.5 flex flex-wrap gap-x-3 text-xs text-muted">{breakdown}</span>
                      </>
                    ) : (
                      <span className="text-muted">—</span>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-5 py-3 text-right tabular-nums">
                    <span className="font-semibold">{numberFormat.format(r.current_qty)}</span>
                    <span className="ml-1 text-xs text-muted">{r.satuan_jual}</span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {!rows.length && !error && (
        <p className="px-5 py-12 text-center text-sm text-muted">
          {filters.q || filters.unit
            ? "Tidak ada item yang cocok dengan filter."
            : "Belum ada mutasi pada periode ini. Centang “Tampilkan item tanpa mutasi” untuk melihat semua item."}
        </p>
      )}

      <Pagination
        page={filters.page}
        pageSize={MOVEMENT_PAGE_SIZE}
        total={total}
        noun="item"
        href={(p) => href(params, { page: p > 1 ? String(p) : "" })}
      />

      <p className="border-t border-border px-5 py-3 text-xs text-muted">
        Selisih stock opname dihitung sebagai masuk (lebih) atau keluar (kurang). Di farmasi, hitungan opname tidak mengubah
        stok sistem; di unit, hitungan langsung menjadi stok.
      </p>
    </section>
  );
}
