import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { formatDate, formatDateTime } from "@/lib/dates";
import {
  COUNT_PAGE_SIZE,
  loadCounts,
  loadSession,
  loadUncounted,
  parseDetailFilters,
  type DetailFilters,
} from "@/lib/opname-sessions";
import { SessionActions } from "@/components/opname-sessions/SessionActions";
import { UncountedRows, type CountableRow } from "@/components/opname-sessions/UncountedRows";
import { Progress, StatusBadge } from "@/components/opname-sessions/parts";
import { SignedQty, numberFormat } from "@/components/history/parts";
import { Pagination } from "@/components/Pagination";
import { ChevronLeftIcon, ClipboardCheckIcon, SearchIcon } from "@/components/icons";
import { Alert, PageHeader, cardClass, fieldClass, primaryButtonClass } from "@/components/ui";

export const metadata: Metadata = { title: "Sesi Stock Opname — Stock RSBB" };

type Params = Partial<Record<"tab" | "q" | "selisih" | "page", string>>;

function detailHref(id: string, f: DetailFilters, changes: Params) {
  const merged: Params = {
    tab: f.tab === "belum" ? "belum" : "",
    q: f.q,
    selisih: f.selisih ? "ada" : "",
    page: f.page > 1 ? String(f.page) : "",
    ...changes,
  };
  const qs = new URLSearchParams(Object.entries(merged).filter((e): e is [string, string] => !!e[1])).toString();
  return qs ? `/stock-opname/${id}?${qs}` : `/stock-opname/${id}`;
}

function Stat({ label, children, hint }: { label: string; children: React.ReactNode; hint?: string }) {
  return (
    <div className={`${cardClass} p-4`}>
      <p className="text-sm text-muted">{label}</p>
      <div className="mt-1 text-2xl font-semibold tabular-nums">{children}</div>
      {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
    </div>
  );
}

export default async function OpnameSessionPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Params>;
}) {
  const { id } = await params;
  const filters = parseDetailFilters(await searchParams);
  const { supabase, user, profile } = await getSession();
  if (!user) redirect("/login");
  // Not a UUID, or not one this person may see: both look the same.
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const session = await loadSession(supabase, id);
  if (!session) notFound();

  const uncounted = session.items_total - session.items_counted;
  const [counts, missing] = await Promise.all([
    filters.tab === "hitungan" ? loadCounts(supabase, id, filters) : null,
    filters.tab === "belum" ? loadUncounted(supabase, id, filters) : null,
  ]);
  const names = { ...counts?.names };
  const canManage =
    profile?.role === "master" || (profile?.role === "staff" && profile.id_gudang === session.id_gudang);
  const canCount = canManage && session.status === "in_progress";

  // A unit's item with nothing recorded yet takes its first count as the starting stock
  // (no selisih), so those rows are marked; the count itself is decided by the database.
  let uncountedRows: CountableRow[] = [];
  if (missing && session.kind === "unit") {
    const ids = missing.rows.map((r) => r.id_inventory);
    const [seenCounts, seenMoves] = ids.length
      ? await Promise.all([
          supabase.from("opname_count").select("id_inventory").in("id_inventory", ids),
          supabase.from("stock_transaction").select("id_inventory").in("id_inventory", ids),
        ])
      : [{ data: [] }, { data: [] }];
    const recorded = new Set([...(seenCounts.data ?? []), ...(seenMoves.data ?? [])].map((r) => r.id_inventory));
    uncountedRows = missing.rows.map((r) => ({ ...r, first: !recorded.has(r.id_inventory) }));
  } else if (missing) {
    uncountedRows = missing.rows.map((r) => ({ ...r, first: false }));
  }
  const firstError = counts?.error ?? missing?.error;
  const total = counts?.total ?? missing?.total ?? 0;

  const [creator, completer] = await Promise.all(
    [session.created_by, session.completed_by].map(async (uid) => {
      if (!uid) return null;
      const { data } = await supabase.from("profiles").select("full_name, email").eq("id", uid).maybeSingle();
      return data ? data.full_name || data.email : null;
    }),
  );

  const tabs = [
    { tab: "hitungan", label: "Hasil hitung", n: session.counts },
    { tab: "belum", label: "Belum dihitung", n: uncounted },
  ] as const;

  return (
    <div className="mx-auto w-full max-w-lg lg:max-w-none">
      <Link href="/stock-opname" className="-mt-2 mb-3 inline-flex items-center gap-1 text-sm font-medium text-muted hover:text-foreground">
        <ChevronLeftIcon className="size-4" /> Stock Opname
      </Link>
      <PageHeader
        title={`${session.nama_gudang} · ${formatDate(session.opname_date)}`}
        description={
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <StatusBadge status={session.status} />
            <span>
              Dimulai {creator ?? "—"}, {formatDateTime(session.created_at)}
            </span>
            {session.completed_at && (
              <span>
                · Selesai {completer ?? "—"}, {formatDateTime(session.completed_at)}
              </span>
            )}
          </span>
        }
        actions={
          <div className="flex flex-col items-end gap-2 sm:flex-row sm:items-start">
            {session.status === "in_progress" && canManage && (
              <Link href={`/opname?gudang=${session.id_gudang}`} className={`${primaryButtonClass} h-10`}>
                <ClipboardCheckIcon className="size-4" /> Lanjut menghitung
              </Link>
            )}
            {canManage && (
              <SessionActions id={id} status={session.status} inventori={session.nama_gudang} uncounted={uncounted} />
            )}
          </div>
        }
      />

      {session.status === "completed" && (
        <div className="mb-4">
          <Alert tone="success">
            Sesi ini sudah selesai dan tidak menerima hitungan baru.
            {canManage && " Buka kembali jika perlu menambah hitungan, atau buat sesi baru dari daftar sesi."}
          </Alert>
        </div>
      )}

      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Item dihitung">
          <Progress counted={session.items_counted} total={session.items_total} />
        </Stat>
        <Stat label="Item selisih" hint="Dari hitungan terakhir tiap item">
          {numberFormat.format(session.items_with_selisih)}
        </Stat>
        <Stat label="Selisih bersih" hint="Jumlah semua selisih">
          {session.items_counted ? <SignedQty value={session.net_selisih} zeroLabel="Sesuai" /> : "—"}
        </Stat>
        <Stat label="Hitungan" hint="Termasuk hitung ulang">
          {numberFormat.format(session.counts)}
        </Stat>
      </div>

      <section className={cardClass}>
        <div className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center lg:p-5">
          <nav className="grid grid-cols-2 gap-1 rounded-xl bg-surface-muted p-1 lg:w-96" aria-label="Isi sesi">
            {tabs.map(({ tab, label, n }) => (
              <Link
                key={tab}
                href={detailHref(id, filters, { tab: tab === "hitungan" ? "" : tab, page: "", selisih: "" })}
                aria-current={filters.tab === tab ? "page" : undefined}
                className={`flex items-center justify-center gap-2 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  filters.tab === tab ? "bg-surface text-foreground shadow-sm" : "text-muted hover:text-foreground"
                }`}
              >
                {label}
                <span className="rounded-full bg-surface-muted px-1.5 text-xs tabular-nums">{numberFormat.format(n)}</span>
              </Link>
            ))}
          </nav>

          {/* A plain GET form: search and the selisih filter live in the URL. */}
          <form action={`/stock-opname/${id}`} className="flex flex-1 flex-wrap items-center gap-2 lg:justify-end">
            {filters.tab === "belum" && <input type="hidden" name="tab" value="belum" />}
            <div className="relative min-w-0 flex-1 lg:w-64 lg:flex-none">
              <SearchIcon className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
              <input
                type="search"
                name="q"
                defaultValue={filters.q}
                placeholder="Cari nama item..."
                aria-label="Cari nama item"
                className={`${fieldClass} h-10 w-full pl-9 pr-3`}
              />
            </div>
            {filters.tab === "hitungan" && (
              <label className="flex cursor-pointer items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  name="selisih"
                  value="ada"
                  defaultChecked={filters.selisih}
                  className="size-4 accent-[var(--primary)]"
                />
                Hanya yang selisih
              </label>
            )}
            <button type="submit" className="h-10 rounded-xl border border-border bg-surface px-4 text-sm font-medium hover:bg-surface-muted">
              Terapkan
            </button>
          </form>
        </div>

        {firstError && (
          <div className="px-4 pb-4 lg:px-5">
            <Alert tone="danger">Gagal memuat data: {firstError.message}</Alert>
          </div>
        )}

        <div className="overflow-x-auto border-t border-border">
          {counts && (
            <table className="w-full min-w-[860px] text-left text-sm">
              <thead className="bg-surface-muted text-xs text-muted">
                <tr>
                  <th className="px-5 py-2.5 font-medium">Item</th>
                  <th className="px-3 py-2.5 text-right font-medium">Stok sistem</th>
                  <th className="px-3 py-2.5 text-right font-medium">Hasil hitung</th>
                  <th className="px-3 py-2.5 text-right font-medium">Selisih</th>
                  <th className="px-3 py-2.5 font-medium">Dihitung oleh</th>
                  {canManage && <th className="px-3 py-2.5 font-medium" />}
                </tr>
              </thead>
              <tbody>
                {counts.rows.map((r) => (
                  <tr key={r.id_opname_count} className="border-t border-border align-top">
                    <td className="px-5 py-3">
                      <Link href={`/riwayat?inv=${r.id_inventory}`} className="font-medium hover:text-primary hover:underline">
                        {r.inventory.item.nama}
                      </Link>
                      {r.inventory.location && (
                        <span className="block text-xs text-muted">{r.inventory.location.nama_lokasi}</span>
                      )}
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums">
                      {numberFormat.format(r.system_qty_snapshot)}
                      <span className="ml-1 text-xs text-muted">{r.inventory.item.satuan_jual}</span>
                    </td>
                    <td className="px-3 py-3 text-right font-medium tabular-nums">{numberFormat.format(r.counted_qty)}</td>
                    <td className="px-3 py-3 text-right">
                      <SignedQty value={r.selisih} zeroLabel="Sesuai" />
                    </td>
                    <td className="px-3 py-3">
                      {names[r.created_by] ?? <span className="text-muted">—</span>}
                      <span className="block text-xs text-muted">{formatDateTime(r.created_at)}</span>
                    </td>
                    {canManage && (
                      <td className="whitespace-nowrap px-3 py-3 text-right">
                        {r.selisih !== 0 && (
                          // A pharmacy count doesn't change the system stock, so the selisih is the suggested
                          // correction; a unit's stock already follows its count, so nothing is suggested.
                          <Link
                            href={`/penyesuaian/baru?inv=${r.id_inventory}&session=${id}${session.kind === "farmasi" ? `&delta=${r.selisih}` : ""}`}
                            className="text-sm font-medium text-primary hover:underline"
                          >
                            Ajukan penyesuaian
                          </Link>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {missing && (
            <UncountedRows
              sessionId={id}
              rows={uncountedRows}
              isUnit={session.kind === "unit"}
              canCount={canCount}
            />
          )}
        </div>

        {!total && !firstError && (
          <p className="px-5 py-12 text-center text-sm text-muted">
            {filters.q || filters.selisih
              ? "Tidak ada yang cocok dengan pencarian."
              : filters.tab === "belum"
                ? "Semua item sudah dihitung."
                : "Belum ada hitungan di sesi ini."}
          </p>
        )}

        <Pagination
          page={filters.page}
          pageSize={COUNT_PAGE_SIZE}
          total={total}
          noun={filters.tab === "belum" ? "item" : "hitungan"}
          href={(p) => detailHref(id, filters, { page: p > 1 ? String(p) : "" })}
        />
      </section>
    </div>
  );
}
