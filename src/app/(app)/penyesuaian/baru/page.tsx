import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { AdjustmentForm, type PickedItem } from "@/components/adjustments/AdjustmentForm";
import { ChevronLeftIcon } from "@/components/icons";
import { Alert, PageHeader, cardClass } from "@/components/ui";

export const metadata: Metadata = { title: "Ajukan Penyesuaian — Stock RSBB" };

type Params = { inv?: string; session?: string; delta?: string };

// A link can pre-fill the form: ?inv= the item (id_inventory), ?session= the
// Stock Opname session it came from, ?delta= the suggested change.
export default async function NewAdjustmentPage({ searchParams }: { searchParams: Promise<Params> }) {
  const params = await searchParams;
  const { supabase, user, profile } = await getSession();
  if (!user) redirect("/login");
  if (profile?.role !== "master" && profile?.role !== "staff") redirect("/penyesuaian");

  const [unitsRes, invRes] = await Promise.all([
    supabase.from("unit").select("id_gudang, nama_gudang, kind").order("nama_gudang"),
    /^\d+$/.test(params.inv ?? "")
      ? supabase
          .from("inventory")
          .select("id_inventory, id_gudang, current_qty, item:id_barang(nama, satuan_jual), location:id_lokasi(nama_lokasi)")
          .eq("id_inventory", params.inv!)
          .maybeSingle()
      : Promise.resolve(null),
  ]);

  type Row = {
    id_inventory: number;
    id_gudang: number;
    current_qty: number;
    item: { nama: string; satuan_jual: string };
    location: { nama_lokasi: string } | null;
  };
  const row = (invRes?.data ?? null) as unknown as Row | null;
  const initialItem: PickedItem | null = row
    ? {
        id_inventory: row.id_inventory,
        id_gudang: row.id_gudang,
        nama: row.item.nama,
        satuan_jual: row.item.satuan_jual,
        lokasi: row.location?.nama_lokasi ?? null,
        current_qty: row.current_qty,
      }
    : null;
  const delta = Number(params.delta);

  return (
    <div className="mx-auto w-full max-w-lg">
      <Link href="/penyesuaian" className="-mt-2 mb-3 inline-flex items-center gap-1 text-sm font-medium text-muted hover:text-foreground">
        <ChevronLeftIcon className="size-4" /> Penyesuaian
      </Link>
      <PageHeader
        title="Ajukan Penyesuaian"
        description="Tambah atau kurangi stok sistem sebuah item. Keuangan menyetujui dulu sebelum stok berubah."
      />

      {unitsRes.error ? (
        <Alert tone="danger">Gagal memuat inventori: {unitsRes.error.message}</Alert>
      ) : !unitsRes.data?.length ? (
        <Alert tone="warning">Akun Anda belum terhubung ke inventori. Hubungi admin.</Alert>
      ) : (
        <div className={`${cardClass} p-5`}>
          <AdjustmentForm
            units={unitsRes.data}
            lockedGudang={profile.role === "staff" ? profile.id_gudang : null}
            initialItem={initialItem}
            initialDelta={Number.isInteger(delta) && delta !== 0 ? delta : null}
            sessionId={/^[0-9a-f-]{36}$/i.test(params.session ?? "") ? params.session! : null}
          />
        </div>
      )}
    </div>
  );
}
