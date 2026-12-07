import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { formatDate, formatDateTime } from "@/lib/dates";
import {
  SESSION_PAGE_SIZE,
  loadSessions,
  parseSessionFilters,
  type SessionSearchParams,
  type SessionSummary,
} from "@/lib/opname-sessions";
import { NewSessionButton } from "@/components/opname-sessions/NewSessionButton";
import { SessionFilters } from "@/components/opname-sessions/SessionFilters";
import { Progress, StatusBadge } from "@/components/opname-sessions/parts";
import { SignedQty, numberFormat } from "@/components/history/parts";
import { Pagination } from "@/components/Pagination";
import { ChevronLeftIcon, ChevronRightIcon } from "@/components/icons";
import { Alert, PageHeader, cardClass } from "@/components/ui";

export const metadata: Metadata = { title: "Stock Opname — Stock RSBB" };

function listHref(params: SessionSearchParams, changes: SessionSearchParams) {
  const next = new URLSearchParams(
    Object.entries({ ...params, ...changes }).filter((e): e is [string, string] => typeof e[1] === "string" && e[1] !== ""),
  );
  const qs = next.toString();
  return qs ? `/stock-opname?${qs}` : "/stock-opname";
}

function Selisih({ s }: { s: SessionSummary }) {
  if (!s.items_counted) return <span className="text-muted">—</span>;
  if (!s.items_with_selisih) return <span className="text-sm font-medium text-emerald-700 dark:text-emerald-400">Sesuai</span>;
  return (
    <div className="text-sm">
      <SignedQty value={s.net_selisih} />
      <span className="block text-xs text-muted">{numberFormat.format(s.items_with_selisih)} item selisih</span>
    </div>
  );
}

// Every Stock Opname session: when, where, how far along, what it found.
// Counting itself happens in /opname (scan or search); this is where a
// session is followed and finished. Staff only get their own inventory's
// sessions back (RLS).
export default async function StockOpnamePage({ searchParams }: { searchParams: Promise<SessionSearchParams> }) {
  const params = await searchParams;
  const filters = parseSessionFilters(params);
  const { supabase, user, profile } = await getSession();
  if (!user) redirect("/login");

  const [result, unitsRes, openRes] = await Promise.all([
    loadSessions(supabase, filters),
    supabase.from("unit").select("id_gudang, nama_gudang, kind").order("nama_gudang"),
    // Inventories that already have a running session can't start another.
    supabase.from("opname_session").select("id_gudang").eq("status", "in_progress"),
  ]);
  // Page past the end (stale link, or filters shrank the results).
  if (result.error?.code === "PGRST103") redirect(listHref(params, { page: "" }));

  const canCount = profile?.role === "master" || profile?.role === "staff";
  const staffUnit = profile?.role === "staff" ? (profile.unit?.nama_gudang ?? "inventori Anda") : null;
  const filtered = Boolean(filters.status || filters.unit || filters.from || filters.to);

  return (
    <div className="mx-auto w-full max-w-lg lg:max-w-none">
      <Link href="/input" className="-mt-2 mb-3 inline-flex items-center gap-1 text-sm font-medium text-muted hover:text-foreground lg:hidden">
        <ChevronLeftIcon className="size-4" /> Input Data
      </Link>
      <PageHeader
        title="Stock Opname"
        description={
          staffUnit
            ? `Sesi stock opname di ${staffUnit}. Buat sesi dulu, lalu hitung item di dalamnya.`
            : "Sesi stock opname semua inventori. Buat sesi dulu, lalu hitung item di dalamnya."
        }
        actions={
          canCount && (
            <NewSessionButton
              units={unitsRes.data ?? []}
              openGudangs={(openRes.data ?? []).map((s: { id_gudang: number }) => s.id_gudang)}
            />
          )
        }
      />

      <div className="mb-4 grid grid-cols-2 gap-3 lg:max-w-md">
        <Link
          href={listHref(params, { status: "in_progress", page: "" })}
          className={`${cardClass} p-4 transition-colors hover:border-primary/40`}
        >
          <p className="text-sm text-muted">Sesi berjalan</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums text-amber-700 dark:text-amber-400">
            {numberFormat.format(result.inProgress)}
          </p>
        </Link>
        <Link
          href={listHref(params, { status: "completed", page: "" })}
          className={`${cardClass} p-4 transition-colors hover:border-primary/40`}
        >
          <p className="text-sm text-muted">Sesi selesai</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums">{numberFormat.format(result.completed)}</p>
        </Link>
      </div>

      <section className={cardClass}>
        <div className="p-4 lg:p-5">
          <SessionFilters units={unitsRes.data ?? []} />
        </div>

        {result.error && (
          <div className="px-4 pb-4 lg:px-5">
            {result.error.code === "PGRST205" ? (
              <Alert tone="warning">
                Data sesi belum tersedia di database. Jalankan <code>supabase/migrations/0015_opname_sessions.sql</code> di
                Supabase SQL Editor, lalu muat ulang halaman ini.
              </Alert>
            ) : (
              <Alert tone="danger">Gagal memuat sesi: {result.error.message}</Alert>
            )}
          </div>
        )}

        {/* Phones: one card per session. */}
        <ul className="border-t border-border lg:hidden">
          {result.sessions.map((s) => (
            <li key={s.id_opname_session} className="border-b border-border last:border-b-0">
              <Link href={`/stock-opname/${s.id_opname_session}`} className="flex items-center gap-3 px-4 py-3.5 active:bg-surface-muted">
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className="truncate text-sm font-medium">{s.nama_gudang}</span>
                    <StatusBadge status={s.status} />
                  </span>
                  <span className="mt-0.5 block text-xs text-muted">
                    {formatDate(s.opname_date)} · {numberFormat.format(s.items_counted)} dari {numberFormat.format(s.items_total)} item
                    {s.items_with_selisih > 0 && ` · ${numberFormat.format(s.items_with_selisih)} selisih`}
                  </span>
                </span>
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
                <th className="px-5 py-2.5 font-medium">Tanggal</th>
                <th className="px-3 py-2.5 font-medium">Inventori</th>
                <th className="px-3 py-2.5 font-medium">Status</th>
                <th className="px-3 py-2.5 font-medium">Dihitung</th>
                <th className="px-3 py-2.5 font-medium">Selisih</th>
                <th className="px-3 py-2.5 font-medium">Dimulai oleh</th>
                <th className="px-3 py-2.5 font-medium">Selesai</th>
                <th className="w-10 px-3 py-2.5" />
              </tr>
            </thead>
            <tbody>
              {result.sessions.map((s) => (
                <tr key={s.id_opname_session} className="border-t border-border align-top hover:bg-surface-muted/50">
                  <td className="whitespace-nowrap px-5 py-3 font-medium">
                    <Link href={`/stock-opname/${s.id_opname_session}`} className="hover:text-primary hover:underline">
                      {formatDate(s.opname_date)}
                    </Link>
                  </td>
                  <td className="px-3 py-3">
                    {s.nama_gudang}
                    <span className="block text-xs text-muted">{s.kind === "farmasi" ? "Farmasi" : "Unit"}</span>
                  </td>
                  <td className="px-3 py-3">
                    <StatusBadge status={s.status} />
                  </td>
                  <td className="px-3 py-3">
                    <Progress counted={s.items_counted} total={s.items_total} />
                  </td>
                  <td className="px-3 py-3">
                    <Selisih s={s} />
                  </td>
                  <td className="px-3 py-3">
                    {result.names[s.created_by] ?? <span className="text-muted">—</span>}
                    <span className="block text-xs text-muted">{formatDateTime(s.created_at)}</span>
                  </td>
                  <td className="px-3 py-3">
                    {s.completed_at ? (
                      <>
                        {s.completed_by ? (result.names[s.completed_by] ?? "—") : "—"}
                        <span className="block text-xs text-muted">{formatDateTime(s.completed_at)}</span>
                      </>
                    ) : (
                      <span className="text-muted">—</span>
                    )}
                  </td>
                  <td className="px-3 py-3">
                    <Link
                      href={`/stock-opname/${s.id_opname_session}`}
                      aria-label={`Buka sesi ${s.nama_gudang} ${formatDate(s.opname_date)}`}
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

        {!result.sessions.length && !result.error && (
          <p className="px-5 py-12 text-center text-sm text-muted">
            {filtered ? "Tidak ada sesi yang cocok dengan filter." : "Belum ada sesi stock opname."}
          </p>
        )}

        <Pagination
          page={filters.page}
          pageSize={SESSION_PAGE_SIZE}
          total={result.total}
          noun="sesi"
          href={(p) => listHref(params, { page: p > 1 ? String(p) : "" })}
        />
      </section>
    </div>
  );
}
