import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { getSession, isUnitStaff } from "@/lib/session";
import { OPNAME_HOME, USAGE_HOME, scanHref } from "@/lib/input-mode";
import { ArrowLeftRightIcon, ArrowRightIcon, BookOpenIcon, ClipboardCheckIcon, EyeIcon, HistoryIcon, SlidersIcon, TableIcon } from "@/components/icons";
import { PageHeader, cardClass } from "@/components/ui";

export const metadata: Metadata = { title: "Input Data — Stock RSBB" };

function ModeCard({
  href,
  icon,
  tone,
  title,
  description,
}: {
  href: string;
  icon: ReactNode;
  tone: string;
  title: string;
  description: string;
}) {
  return (
    <Link
      href={href}
      className={`${cardClass} group flex items-center gap-4 p-5 transition-colors hover:border-primary/40 active:bg-surface-muted`}
    >
      <span className={`grid size-14 shrink-0 place-items-center rounded-2xl ${tone}`}>{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-lg font-semibold tracking-tight">{title}</span>
        <span className="mt-0.5 block text-sm text-muted">{description}</span>
      </span>
      <ArrowRightIcon className="size-5 shrink-0 text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
    </Link>
  );
}

export default async function InputPage() {
  const { profile } = await getSession();
  const canInput = profile?.role === "master" || profile?.role === "staff";
  const inventoryName = profile?.role === "staff" ? profile.unit?.nama_gudang : null;
  // Hospital units record Pemakaian where the pharmacy records Mutasi.
  const unitStaff = isUnitStaff(profile);

  return (
    <div className="mx-auto w-full max-w-lg">
      <PageHeader
        title="Input Data"
        description={
          canInput
            ? `Pilih jenis pencatatan, lalu scan item satu per satu${inventoryName ? ` di ${inventoryName}` : ""}.`
            : "Akun ini hanya dapat melihat data."
        }
      />

      <div className="flex flex-col gap-3">
        {canInput ? (
          <>
            {unitStaff ? (
              <ModeCard
                href={USAGE_HOME}
                icon={<ArrowLeftRightIcon className="size-7" />}
                tone="bg-primary/12 text-primary"
                title="Pemakaian"
                description="Catat barang yang dipakai di unit: scan label atau cari nama item."
              />
            ) : (
              <ModeCard
                href={scanHref("mutasi")}
                icon={<ArrowLeftRightIcon className="size-7" />}
                tone="bg-primary/12 text-primary"
                title="Mutasi"
                description="Catat barang masuk (penerimaan, retur dari unit) dan keluar (pengiriman, retur, pemusnahan)."
              />
            )}
            {/* Typing many rows in a table is a computer thing; phones scan instead. */}
            <div className="hidden lg:block">
              <ModeCard
                href="/mutasi"
                icon={<TableIcon className="size-7" />}
                tone="bg-primary/12 text-primary"
                title={unitStaff ? "Pemakaian dari Tabel" : "Mutasi dari Tabel"}
                description="Isi banyak item sekaligus di komputer: ketik jumlah atau sisa stok, perubahannya langsung terlihat."
              />
            </div>
            <ModeCard
              href={OPNAME_HOME}
              icon={<ClipboardCheckIcon className="size-7" />}
              tone="bg-amber-500/15 text-amber-600 dark:text-amber-400"
              title="Stock Opname"
              description={
                unitStaff
                  ? "Hitung stok fisik di unit: scan label atau cari nama item."
                  : "Hitung stok fisik dan catat selisihnya dengan stok sistem."
              }
            />
          </>
        ) : (
          <ModeCard
            href={scanHref(null)}
            icon={<EyeIcon className="size-7" />}
            tone="bg-sky-500/12 text-sky-600 dark:text-sky-400"
            title="Lihat Stok"
            description="Scan label item untuk melihat stoknya."
          />
        )}
        <ModeCard
          href="/penyesuaian"
          icon={<SlidersIcon className="size-7" />}
          tone="bg-violet-500/12 text-violet-600 dark:text-violet-400"
          title="Penyesuaian"
          description={
            profile?.role === "finance"
              ? "Setujui atau tolak pengajuan penambahan dan pengurangan stok."
              : canInput
                ? "Ajukan penambahan atau pengurangan stok yang selisih, untuk disetujui keuangan."
                : "Lihat pengajuan penyesuaian stok dan statusnya."
          }
        />
        <ModeCard
          href="/riwayat"
          icon={<HistoryIcon className="size-7" />}
          tone="bg-surface-muted text-muted"
          title="Riwayat"
          description="Lihat mutasi dan stock opname yang sudah tercatat."
        />
        <ModeCard
          href="/panduan"
          icon={<BookOpenIcon className="size-7" />}
          tone="bg-surface-muted text-muted"
          title="Panduan"
          description="Cara memakai Stock RSBB, sesuai peran akun Anda."
        />
      </div>
    </div>
  );
}
