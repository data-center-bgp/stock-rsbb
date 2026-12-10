"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { SpinnerIcon } from "@/components/icons";
import { Alert, primaryButtonClass, secondaryButtonClass } from "@/components/ui";

type Props = { idBarang: number; nama: string; active: boolean; totalQty: number };

// Master only (the item RLS lets only a master write). "Nonaktif" is for an item that isn't needed
// any more: it is hidden from lists and pickers, but its history stays (0022). Only an item with
// no stock left can be switched off (the database refuses otherwise), and stock coming back
// switches it on again.
export function ItemActive({ idBarang, nama, active, totalQty }: Props) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function set(next: boolean) {
    setBusy(true);
    setError(null);
    const { data, error } = await createClient().from("item").update({ is_active: next }).eq("id_barang", idBarang).select("id_barang");
    setBusy(false);
    if (error) return setError(error.message);
    // RLS hides the row from a non-master's update instead of raising.
    if (!data?.length) return setError("Status tidak tersimpan: hanya master yang dapat mengubah status barang.");
    setConfirming(false);
    router.refresh();
  }

  if (!active)
    return (
      <div className="flex flex-col gap-2">
        <button type="button" onClick={() => set(true)} disabled={busy} className={`${primaryButtonClass} h-8 px-3 text-xs`}>
          {busy ? <SpinnerIcon className="size-4" /> : "Aktifkan kembali"}
        </button>
        {error && <Alert tone="danger">{error}</Alert>}
      </div>
    );

  if (totalQty > 0)
    return (
      <p className="max-w-xs self-center text-xs text-muted">
        Masih ada stok ({new Intl.NumberFormat("id-ID").format(totalQty)}): barang tetap aktif. Nonaktifkan setelah stoknya habis.
      </p>
    );

  if (!confirming)
    return (
      <button type="button" onClick={() => setConfirming(true)} className={`${secondaryButtonClass} h-8 px-3 text-xs`}>
        Nonaktifkan barang
      </button>
    );

  return (
    <div className="rounded-xl border border-border bg-surface p-3">
      <p className="text-sm">
        Nonaktifkan <span className="font-semibold">{nama}</span>? Barang tidak tampil lagi di Data Stok, Stock Opname, tabel Mutasi/Pemakaian, dan Label QR.
        Riwayatnya tetap ada, dan label yang discan tetap bisa dipakai. Aktif lagi otomatis saat ada stok masuk, atau bisa diaktifkan kembali kapan saja.
      </p>
      <div className="mt-3 flex gap-2">
        <button type="button" onClick={() => set(false)} disabled={busy} className={`${primaryButtonClass} h-8 px-3 text-xs`}>
          {busy ? <SpinnerIcon className="size-4" /> : "Ya, nonaktifkan"}
        </button>
        <button type="button" onClick={() => setConfirming(false)} disabled={busy} className={`${secondaryButtonClass} h-8 px-3 text-xs`}>
          Batal
        </button>
      </div>
      {error && (
        <div className="mt-2">
          <Alert tone="danger">{error}</Alert>
        </div>
      )}
    </div>
  );
}
