import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getSession } from "@/lib/session";
import { DesktopOnly } from "@/components/shell/DesktopOnly";
import { UnitItemImport } from "@/components/unit-items/UnitItemImport";
import { PageHeader, secondaryButtonClass } from "@/components/ui";

export const metadata: Metadata = { title: "Impor Item Unit — Stock RSBB" };

export default async function UnitItemImportPage() {
  const { supabase, profile } = await getSession();
  // Masters only; the actions and the database check the role again.
  if (profile?.role !== "master") notFound();

  const [{ data: units }, held] = await Promise.all([
    supabase.from("unit").select("id_gudang, nama_gudang").eq("kind", "unit").order("nama_gudang"),
    supabase.from("inventory").select("id_inventory, unit!inner(kind)", { count: "exact", head: true }).eq("unit.kind", "unit"),
  ]);

  return (
    <DesktopOnly>
      <PageHeader
        title="Impor Item Unit"
        description="Isi daftar item awal inventori unit dari Excel, supaya unit bisa langsung mulai mencatat. Barang yang belum ada di katalog ikut ditambahkan ke katalog; stok awal boleh diisi."
        actions={
          <a href="/impor-item/template" download className={`${secondaryButtonClass} h-10 px-4 text-sm`}>
            Unduh templat
          </a>
        }
      />
      <UnitItemImport units={units ?? []} held={held.count ?? 0} />
    </DesktopOnly>
  );
}
