import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getSession } from "@/lib/session";
import { DesktopOnly } from "@/components/shell/DesktopOnly";
import { StockImport } from "@/components/stock-import/StockImport";
import { PageHeader, secondaryButtonClass } from "@/components/ui";

export const metadata: Metadata = { title: "Impor Stok — Stock RSBB" };

export default async function StockImportPage() {
  const { profile } = await getSession();
  // Masters only; the actions and the database check the role again.
  if (profile?.role !== "master") notFound();

  return (
    <DesktopOnly>
      <PageHeader
        title="Impor Stok"
        description="Catat banyak mutasi sekaligus dari Excel. Setiap baris menjadi satu transaksi, sama seperti diinput satu per satu, lengkap di Riwayat."
        actions={
          // A plain link: the browser downloads the file the route serves.
          <a href="/impor-stok/template" download className={`${secondaryButtonClass} h-10 px-4 text-sm`}>
            Unduh templat
          </a>
        }
      />
      <StockImport />
    </DesktopOnly>
  );
}
