import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { formatDateTime } from "@/lib/dates";
import { loadAdjustment } from "@/lib/adjustments";
import { AdjustmentActions } from "@/components/adjustments/AdjustmentActions";
import { AdjustmentBadge } from "@/components/adjustments/parts";
import { DetailList, SignedQty, numberFormat } from "@/components/history/parts";
import { ChevronLeftIcon } from "@/components/icons";
import { Alert, PageHeader, cardClass } from "@/components/ui";

export const metadata: Metadata = { title: "Penyesuaian — Stock RSBB" };

export default async function AdjustmentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, user, profile } = await getSession();
  if (!user) redirect("/login");
  // Not a UUID, or not one this person may see: both look the same.
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const found = await loadAdjustment(supabase, id);
  if (!found) notFound();
  const { row: a, names } = found;

  const unit = a.inventory.item.satuan_jual;
  const pending = a.status === "pending";
  const canDecide = pending && (profile?.role === "finance" || profile?.role === "master");
  const canCancel = pending && (profile?.role === "master" || a.submitted_by === user.id);
  const after = a.inventory.current_qty + a.delta;
  const effect = `${a.inventory.item.nama}: ${numberFormat.format(a.inventory.current_qty)} → ${numberFormat.format(after)} ${unit}.`;

  return (
    <div className="mx-auto w-full max-w-lg lg:max-w-3xl">
      <Link href="/penyesuaian" className="-mt-2 mb-3 inline-flex items-center gap-1 text-sm font-medium text-muted hover:text-foreground">
        <ChevronLeftIcon className="size-4" /> Penyesuaian
      </Link>
      <PageHeader
        title={a.inventory.item.nama}
        description={
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <AdjustmentBadge status={a.status} />
            <span>
              {a.inventory.unit.nama_gudang}
              {a.inventory.location ? ` · ${a.inventory.location.nama_lokasi}` : ""}
            </span>
          </span>
        }
        actions={(canDecide || canCancel) && <AdjustmentActions id={id} canDecide={canDecide} canCancel={canCancel} effect={effect} />}
      />

      {pending && !canDecide && (
        <div className="mb-4">
          <Alert tone="warning">
            Menunggu persetujuan keuangan. Stok baru berubah setelah disetujui.
          </Alert>
        </div>
      )}
      {a.status === "approved" && (
        <div className="mb-4">
          <Alert tone="success">
            Disetujui. Stok sudah berubah dan tercatat di{" "}
            <Link href={`/riwayat?inv=${a.id_inventory}`} className="font-medium underline">
              riwayat item ini
            </Link>
            .
          </Alert>
        </div>
      )}
      {a.status === "rejected" && (
        <div className="mb-4">
          <Alert tone="danger">Ditolak{a.decision_note ? `: ${a.decision_note}` : "."} Stok tidak berubah.</Alert>
        </div>
      )}

      <section className={`${cardClass} p-5`}>
        <DetailList
          items={[
            { label: "Perubahan", value: <SignedQty value={a.delta} unit={unit} /> },
            {
              label: "Stok sistem",
              value:
                a.status === "approved"
                  ? `${numberFormat.format(a.inventory.current_qty)} ${unit} sekarang`
                  : pending
                    ? `${numberFormat.format(a.inventory.current_qty)} → ${numberFormat.format(after)} ${unit} jika disetujui`
                    : `${numberFormat.format(a.inventory.current_qty)} ${unit}`,
            },
            { label: "Alasan", value: a.reason },
            a.id_opname_session
              ? {
                  label: "Stock opname",
                  value: (
                    <Link href={`/stock-opname/${a.id_opname_session}`} className="font-medium text-primary hover:underline">
                      Lihat sesinya
                    </Link>
                  ),
                }
              : null,
            { label: "Diajukan oleh", value: names[a.submitted_by] ?? "—" },
            { label: "Diajukan pada", value: formatDateTime(a.submitted_at) },
            a.decided_at
              ? {
                  label: a.status === "cancelled" ? "Dibatalkan oleh" : a.status === "approved" ? "Disetujui oleh" : "Ditolak oleh",
                  value: a.decided_by ? (names[a.decided_by] ?? "—") : "—",
                }
              : null,
            a.decided_at ? { label: "Diputuskan pada", value: formatDateTime(a.decided_at) } : null,
            a.decision_note && a.status !== "rejected" ? { label: "Catatan", value: a.decision_note } : null,
          ]}
        />
        <Link href={`/riwayat?inv=${a.id_inventory}`} className="mt-4 inline-block text-sm font-medium text-primary hover:underline">
          Riwayat item ini
        </Link>
      </section>
    </div>
  );
}
