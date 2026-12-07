import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { scanHref } from "@/lib/input-mode";
import { formatDateTime } from "@/lib/dates";
import {
  ADJUSTMENT_PAGE_SIZE,
  ADJUSTMENT_STATUS,
  loadAdjustments,
  parseAdjustmentFilters,
  type AdjustmentSearchParams,
} from "@/lib/adjustments";
import { AdjustmentBadge } from "@/components/adjustments/parts";
import { SignedQty, numberFormat } from "@/components/history/parts";
import { Pagination } from "@/components/Pagination";
import { ChevronLeftIcon, ChevronRightIcon, PlusIcon, ScanLineIcon } from "@/components/icons";
import { Alert, PageHeader, cardClass, fieldClass, primaryButtonClass, secondaryButtonClass } from "@/components/ui";

export const metadata: Metadata = { title: "Penyesuaian — Stock RSBB" };

function listHref(params: AdjustmentSearchParams, changes: AdjustmentSearchParams) {
  const next = new URLSearchParams(
    Object.entries({ ...params, ...changes }).filter((e): e is [string, string] => typeof e[1] === "string" && e[1] !== ""),
  );
  const qs = next.toString();
  return qs ? `/penyesuaian?${qs}` : "/penyesuaian";
}

// Stock adjustments: someone submits a + or − to an item's stock with the
// reason, finance (or a master) approves or rejects, and only an approval moves the stock
// (and shows up in the item's Riwayat). Staff see their own inventory's.
export default async function AdjustmentsPage({ searchParams }: { searchParams: Promise<AdjustmentSearchParams> }) {
  const params = await searchParams;
  const filters = parseAdjustmentFilters(params);
  const { supabase, user, profile } = await getSession();
  if (!user) redirect("/login");

  const [result, unitsRes] = await Promise.all([
    loadAdjustments(supabase, filters),
    supabase.from("unit").select("id_gudang, nama_gudang").order("nama_gudang"),
  ]);
  // Page past the end (stale link, or filters shrank the results).
  if (result.error?.code === "PGRST103") redirect(listHref(params, { page: "" }));

  const canSubmit = profile?.role === "master" || profile?.role === "staff";
  const isFinance = profile?.role === "finance";
  const isMaster = profile?.role === "master";
  const units = unitsRes.data ?? [];
  const filtered = Boolean(filters.status || filters.unit);
  const base = `/penyesuaian`;

  return (
    <div className="mx-auto w-full max-w-lg lg:max-w-none">
      <Link href="/input" className="-mt-2 mb-3 inline-flex items-center gap-1 text-sm font-medium text-muted hover:text-foreground lg:hidden">
        <ChevronLeftIcon className="size-4" /> Input Data
      </Link>
      <PageHeader
        title="Penyesuaian"
        description={
          isFinance
            ? "Pengajuan penambahan atau pengurangan stok yang menunggu persetujuan Anda."
            : isMaster
              ? "Ajukan penambahan atau pengurangan stok, dan setujui atau tolak pengajuan yang menunggu."
              : "Ajukan penambahan atau pengurangan stok yang selisih. Stok baru berubah setelah disetujui keuangan."
        }
        actions={
          canSubmit && (
            <div className="flex flex-wrap items-center gap-2">
              <Link href={scanHref("penyesuaian")} className={`${secondaryButtonClass} h-10 px-4 text-sm`}>
                <ScanLineIcon className="size-4" /> Scan label
              </Link>
              <Link href={`${base}/baru`} className={`${primaryButtonClass} h-10`}>
                <PlusIcon className="size-4" /> Ajukan penyesuaian
              </Link>
            </div>
          )
        }
      />

      <Link
        href={listHref(params, { status: "pending", page: "" })}
        className={`${cardClass} mb-4 flex max-w-sm items-center justify-between gap-4 p-4 transition-colors hover:border-primary/40`}
      >
        <span>
          <span className="block text-sm text-muted">Menunggu persetujuan</span>
          <span className="mt-1 block text-2xl font-semibold tabular-nums text-amber-700 dark:text-amber-400">
            {numberFormat.format(result.pending)}
          </span>
        </span>
        <ChevronRightIcon className="size-4 text-muted" />
      </Link>

      <section className={cardClass}>
        <form action={base} className="flex flex-col gap-2 p-4 sm:flex-row sm:flex-wrap sm:items-center lg:p-5">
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
          <select name="status" defaultValue={filters.status} aria-label="Status" className={`${fieldClass} h-10 cursor-pointer pl-3 pr-8`}>
            <option value="">Semua status</option>
            {Object.entries(ADJUSTMENT_STATUS).map(([value, { label }]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
          <button type="submit" className="h-10 rounded-xl border border-border bg-surface px-4 text-sm font-medium hover:bg-surface-muted">
            Terapkan
          </button>
        </form>

        {result.error && (
          <div className="px-4 pb-4 lg:px-5">
            {result.error.code === "PGRST205" ? (
              <Alert tone="warning">
                Data penyesuaian belum tersedia di database. Jalankan <code>0017_adjustment_types.sql</code>, lalu{" "}
                <code>0018_adjustments.sql</code> di Supabase SQL Editor, dan muat ulang halaman ini.
              </Alert>
            ) : (
              <Alert tone="danger">Gagal memuat penyesuaian: {result.error.message}</Alert>
            )}
          </div>
        )}

        {/* Phones: one card per request. */}
        <ul className="border-t border-border lg:hidden">
          {result.rows.map((r) => (
            <li key={r.id_adjustment} className="border-b border-border last:border-b-0">
              <Link href={`${base}/${r.id_adjustment}`} className="flex items-center gap-3 px-4 py-3.5 active:bg-surface-muted">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{r.inventory.item.nama}</span>
                  <span className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-muted">
                    <AdjustmentBadge status={r.status} />
                    {r.inventory.unit.nama_gudang} · {formatDateTime(r.submitted_at)}
                  </span>
                </span>
                <SignedQty value={r.delta} unit={r.inventory.item.satuan_jual} />
                <ChevronRightIcon className="size-4 shrink-0 text-muted" />
              </Link>
            </li>
          ))}
        </ul>

        {/* Desktop: a table. */}
        <div className="hidden overflow-x-auto border-t border-border lg:block">
          <table className="w-full text-left text-sm">
            <thead className="bg-surface-muted text-xs text-muted">
              <tr>
                <th className="px-5 py-2.5 font-medium">Diajukan</th>
                <th className="px-3 py-2.5 font-medium">Item</th>
                <th className="px-3 py-2.5 font-medium">Inventori</th>
                <th className="px-3 py-2.5 text-right font-medium">Perubahan</th>
                <th className="px-3 py-2.5 font-medium">Alasan</th>
                <th className="px-3 py-2.5 font-medium">Status</th>
                <th className="px-3 py-2.5 font-medium">Diputuskan</th>
                <th className="w-10 px-3 py-2.5" />
              </tr>
            </thead>
            <tbody>
              {result.rows.map((r) => (
                <tr key={r.id_adjustment} className="border-t border-border align-top hover:bg-surface-muted/50">
                  <td className="whitespace-nowrap px-5 py-3">
                    <Link href={`${base}/${r.id_adjustment}`} className="font-medium hover:text-primary hover:underline">
                      {formatDateTime(r.submitted_at)}
                    </Link>
                    <span className="block text-xs text-muted">{result.names[r.submitted_by] ?? "—"}</span>
                  </td>
                  <td className="px-3 py-3">
                    {r.inventory.item.nama}
                    {r.inventory.location && <span className="block text-xs text-muted">{r.inventory.location.nama_lokasi}</span>}
                  </td>
                  <td className="px-3 py-3">{r.inventory.unit.nama_gudang}</td>
                  <td className="px-3 py-3 text-right">
                    <SignedQty value={r.delta} unit={r.inventory.item.satuan_jual} />
                  </td>
                  <td className="max-w-xs px-3 py-3">
                    <span className="line-clamp-2">{r.reason}</span>
                  </td>
                  <td className="px-3 py-3">
                    <AdjustmentBadge status={r.status} />
                  </td>
                  <td className="px-3 py-3">
                    {r.decided_at ? (
                      <>
                        {r.decided_by ? (result.names[r.decided_by] ?? "—") : "—"}
                        <span className="block text-xs text-muted">{formatDateTime(r.decided_at)}</span>
                      </>
                    ) : (
                      <span className="text-muted">—</span>
                    )}
                  </td>
                  <td className="px-3 py-3">
                    <Link
                      href={`${base}/${r.id_adjustment}`}
                      aria-label={`Buka pengajuan ${r.inventory.item.nama}`}
                      className="grid size-8 place-items-center rounded-lg text-muted hover:bg-surface-muted hover:text-foreground"
                    >
                      <ChevronRightIcon className="size-4" />
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {!result.rows.length && !result.error && (
          <p className="px-5 py-12 text-center text-sm text-muted">
            {filtered ? "Tidak ada pengajuan yang cocok dengan filter." : "Belum ada pengajuan penyesuaian."}
          </p>
        )}

        <Pagination
          page={filters.page}
          pageSize={ADJUSTMENT_PAGE_SIZE}
          total={result.total}
          noun="pengajuan"
          href={(p) => listHref(params, { page: p > 1 ? String(p) : "" })}
        />
      </section>
    </div>
  );
}
