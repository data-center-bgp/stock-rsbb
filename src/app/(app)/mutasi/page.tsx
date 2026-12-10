import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { todayInAppZone } from "@/lib/dates";
import { DesktopOnly } from "@/components/shell/DesktopOnly";
import { GudangPicker } from "@/components/opname/GudangPicker";
import { MutasiTable, type MutasiRow } from "@/components/mutasi/MutasiTable";
import { Pagination } from "@/components/Pagination";
import { ChevronLeftIcon, SearchIcon } from "@/components/icons";
import { Alert, PageHeader, cardClass, fieldClass } from "@/components/ui";
import type { Unit } from "@/lib/types";

export const metadata: Metadata = { title: "Mutasi dari Tabel — Stock RSBB" };

const PAGE_SIZE = 50;

// Recording Mutasi (the pharmacy) or Pemakaian (a hospital unit) for many items
// at once on a computer: the type, date and distributor/unit are chosen once,
// then each item gets its quantity, or the stock left, typed into its row.
export default async function MutasiTablePage({
  searchParams,
}: {
  searchParams: Promise<{ gudang?: string; q?: string; page?: string }>;
}) {
  const params = await searchParams;
  const { supabase, profile } = await getSession();
  if (profile?.role !== "master" && profile?.role !== "staff") redirect("/input");

  let gudangs: Unit[] = [];
  let current: Unit | null = null;
  if (profile.role === "staff") {
    current = profile.unit && profile.id_gudang ? { id_gudang: profile.id_gudang, ...profile.unit } : null;
  } else {
    const { data } = await supabase.from("unit").select("id_gudang, nama_gudang, kind").order("nama_gudang");
    gudangs = ((data ?? []) as Unit[]).sort((a, b) => (a.kind === b.kind ? 0 : a.kind === "farmasi" ? -1 : 1));
    current = gudangs.find((g) => String(g.id_gudang) === params.gudang) ?? gudangs[0] ?? null;
  }

  const q = (params.q ?? "").trim().slice(0, 100);
  const page = Number.isInteger(Number(params.page)) && Number(params.page) > 0 ? Number(params.page) : 1;
  const isUnit = current?.kind === "unit";

  let rows: MutasiRow[] = [];
  let total = 0;
  let loadError: string | null = null;
  if (current) {
    const from = (page - 1) * PAGE_SIZE;
    const { data, count, error } = await supabase
      .from("inventory")
      .select("id_inventory, current_qty, item:id_barang!inner(nama, satuan_jual, is_active), location:id_lokasi(nama_lokasi)", { count: "exact" })
      .eq("id_gudang", current.id_gudang)
      .eq("item.is_active", true) // inactive items (0022) are left out
      .ilike("item.nama", `%${q.replace(/[\\%_]/g, "\\$&")}%`)
      .order("item(nama)")
      .order("id_inventory")
      .range(from, from + PAGE_SIZE - 1);
    loadError = error?.message ?? null;
    total = count ?? 0;
    rows = ((data ?? []) as unknown as { id_inventory: number; current_qty: number; item: { nama: string; satuan_jual: string }; location: { nama_lokasi: string } | null }[]).map(
      (r) => ({
        id_inventory: r.id_inventory,
        item_nama: r.item.nama,
        satuan_jual: r.item.satuan_jual,
        nama_lokasi: r.location?.nama_lokasi ?? null,
        current_qty: r.current_qty,
      }),
    );

    // Unit items with no record yet ask for their starting stock with the first
    // Pemakaian. no_record is a computed field (0021); before that migration
    // has run this simply fails and no row asks for it.
    if (isUnit && rows.length) {
      const { data: fresh } = await supabase
        .from("inventory")
        .select("id_inventory, no_record")
        .in(
          "id_inventory",
          rows.map((r) => r.id_inventory),
        );
      const noRecord = new Set(((fresh ?? []) as { id_inventory: number; no_record: boolean }[]).filter((f) => f.no_record).map((f) => f.id_inventory));
      rows = rows.map((r) => ({ ...r, no_record: noRecord.has(r.id_inventory) }));
    }
  }

  const href = (p: number) => {
    const qs = new URLSearchParams({ ...(profile.role === "master" && current ? { gudang: String(current.id_gudang) } : {}), ...(q ? { q } : {}), ...(p > 1 ? { page: String(p) } : {}) }).toString();
    return qs ? `/mutasi?${qs}` : "/mutasi";
  };

  return (
    <DesktopOnly>
      <Link href="/input" className="-mt-2 mb-3 inline-flex items-center gap-1 text-sm font-medium text-muted hover:text-foreground">
        <ChevronLeftIcon className="size-4" /> Input Data
      </Link>
      <PageHeader
        title={isUnit ? "Pemakaian dari Tabel" : "Mutasi dari Tabel"}
        description={
          current
            ? `Catat ${isUnit ? "pemakaian" : "mutasi"} banyak item di ${current.nama_gudang}: ketik jumlahnya atau sisa stoknya langsung di tabel.`
            : "Catat mutasi banyak item sekaligus."
        }
      />

      {!current ? (
        <Alert tone="warning">Akun Anda belum terhubung ke inventori. Hubungi admin.</Alert>
      ) : (
        <div className="flex flex-col gap-4">
          {profile.role === "master" && (
            <div className="max-w-md">
              <GudangPicker gudangs={gudangs} value={current.id_gudang} basePath="/mutasi" />
            </div>
          )}

          {loadError && <Alert tone="danger">Gagal memuat item: {loadError}</Alert>}

          <section className={cardClass}>
            <MutasiTable
              key={current.id_gudang}
              rows={rows}
              isUnit={isUnit}
              today={todayInAppZone()}
              toolbar={
                // A plain GET form: the search lives in the URL.
                <form action="/mutasi" className="flex items-center gap-2">
                  {profile.role === "master" && <input type="hidden" name="gudang" value={current.id_gudang} />}
                  <div className="relative">
                    <SearchIcon className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
                    <input
                      type="search"
                      name="q"
                      defaultValue={q}
                      placeholder="Cari nama item..."
                      aria-label="Cari nama item"
                      className={`${fieldClass} h-10 w-64 pl-9 pr-3`}
                    />
                  </div>
                  <button type="submit" className="h-10 rounded-xl border border-border bg-surface px-4 text-sm font-medium hover:bg-surface-muted">
                    Cari
                  </button>
                </form>
              }
            />
            {!rows.length && !loadError && (
              <p className="px-5 py-12 text-center text-sm text-muted">
                {q
                  ? "Tidak ada item yang cocok dengan pencarian."
                  : isUnit
                    ? "Belum ada item di unit ini. Master bisa mengisinya lewat Impor Item Unit."
                    : "Belum ada item di inventori ini."}
              </p>
            )}
            <Pagination page={page} pageSize={PAGE_SIZE} total={total} noun="item" href={href} />
          </section>
        </div>
      )}
    </DesktopOnly>
  );
}
