"use client";

import Link from "next/link";
import { useState } from "react";
import { todayInAppZone } from "@/lib/dates";
import { saveStockTransaction } from "@/lib/save-transaction";
import { offlineDb } from "@/lib/offline/db";
import { USAGE_HOME, scanHref } from "@/lib/input-mode";
import { ScanLineIcon, SearchIcon, SpinnerIcon } from "@/components/icons";
import { Alert, fieldClass, inputClass, primaryButtonClass, secondaryButtonClass } from "@/components/ui";
import { QuantityField, useQuantityEntry } from "@/components/scan/QuantityField";
import type { InventoryDetail } from "@/lib/types";

// A hospital unit's Mutasi: it only records what it uses (out_usage). Stock
// comes in and goes back through the pharmacy, which the database mirrors
// into the unit (0013_unit_usage.sql). The first use of an item with no
// record yet also asks for the stock the unit had before it (Stok awal), so
// staff don't have to wait for a Stock Opname (0021_unit_starting_stock.sql).
export function UsageForm({
  inventory,
  noRecord = false,
  onSaved,
}: {
  inventory: InventoryDetail;
  /** The item has no transaction or count yet: ask for its starting stock. */
  noRecord?: boolean;
  onSaved?: (delta: number) => void;
}) {
  const today = todayInAppZone();
  const [date, setDate] = useState(today);
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "queued" | "error">("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const unit = inventory.item.satuan_jual;
  // Set once this form has sent a starting stock (saved or queued), so it isn't asked twice.
  const [started, setStarted] = useState(false);
  const askStart = noRecord && !started;
  const [awalText, setAwalText] = useState(inventory.current_qty > 0 ? String(inventory.current_qty) : "");
  const awal = /^\d{1,9}$/.test(awalText.trim()) ? Number(awalText.trim()) : null;
  // The stock the use is taken from: the starting stock being entered, or the unit's stock.
  const base = askStart ? (awal ?? 0) : inventory.current_qty;
  const entry = useQuantityEntry(base, "out", "1");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const qty = entry.quantity;
    const problem =
      askStart && awal === null
        ? "Isi stok awal: jumlah barang di unit sebelum pemakaian ini (bilangan bulat 0 atau lebih)."
        : (entry.problem ??
          (!Number.isInteger(qty) || qty <= 0
            ? "Jumlah harus bilangan bulat lebih dari 0."
            : qty > base
              ? askStart
                ? `Jumlah melebihi stok awal (${base} ${unit}).`
                : `Jumlah melebihi stok unit (${inventory.current_qty} ${unit}). Lakukan stock opname jika stok fisik berbeda.`
              : !date || date > today
                ? "Tanggal pemakaian tidak boleh setelah hari ini."
                : null));
    if (problem) {
      setStatus("error");
      setErrorMessage(problem);
      return;
    }

    setStatus("saving");
    setErrorMessage(null);
    const result = await saveStockTransaction({
      id_inventory: inventory.id_inventory,
      type: "out_usage",
      quantity: qty,
      transaction_date: date,
      id_distributor: null,
      id_hospital_unit: null,
      batch_number: null,
      expiry_date: null,
      stok_awal: askStart ? awal : null,
    });
    if (result.status === "error") {
      setStatus("error");
      setErrorMessage(result.message);
      return;
    }
    setStatus(result.status);
    entry.reset();
    if (askStart) {
      setStarted(true);
      // Later scans of this item offline shouldn't ask for it again either.
      await offlineDb.inventoryCache.update(inventory.id_inventory, { no_record: false }).catch(() => {});
    }
    // A queued row isn't in the database yet, so the stock shown stays as it was.
    // With a starting stock the stock becomes awal − qty, not current − qty.
    if (result.status === "saved") onSaved?.(base - qty - inventory.current_qty);
  }

  if (status === "saved" || status === "queued") {
    return (
      <div className="flex flex-col gap-3">
        {status === "saved" ? (
          <Alert tone="success">Pemakaian tersimpan.</Alert>
        ) : (
          <Alert tone="warning">Tidak ada koneksi — pemakaian disimpan di HP dan akan tersinkron otomatis.</Alert>
        )}
        <Link href={scanHref("pemakaian")} className={`${primaryButtonClass} w-full`}>
          <ScanLineIcon className="size-4" /> Scan item berikutnya
        </Link>
        <Link href={USAGE_HOME} className={`${secondaryButtonClass} h-11 w-full px-4 text-sm`}>
          <SearchIcon className="size-4" /> Cari item lain
        </Link>
        <button type="button" onClick={() => setStatus("idle")} className={`${secondaryButtonClass} h-11 px-4 text-sm`}>
          Catat pemakaian lagi untuk item ini
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5" noValidate>
      {askStart && (
        <div className="flex flex-col gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3">
          <label htmlFor="stok-awal" className="text-sm font-medium">
            Stok awal ({unit || "jumlah"})
          </label>
          <p className="text-xs text-muted">
            Item ini belum punya catatan di unit. Isi jumlah barang di unit sebelum pemakaian ini; stok unit dimulai dari angka ini.
          </p>
          <input
            id="stok-awal"
            type="number"
            inputMode="numeric"
            min={0}
            step={1}
            value={awalText}
            onChange={(e) => setAwalText(e.target.value)}
            className={`${fieldClass} h-12 w-full px-3.5 text-lg font-semibold tabular-nums`}
          />
        </div>
      )}
      <QuantityField entry={entry} current={base} unit={unit} label="Jumlah dipakai" stockLabel={askStart ? "Stok awal" : "Stok unit"} />

      <div className="flex flex-col gap-1.5">
        <label htmlFor="date" className="text-sm font-medium">
          Tanggal Pemakaian
        </label>
        <input
          id="date"
          type="date"
          max={today}
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className={`${inputClass} px-3.5`}
        />
      </div>

      <button type="submit" disabled={status === "saving"} className={`${primaryButtonClass} w-full`}>
        {status === "saving" && <SpinnerIcon className="size-4" />}
        {status === "saving" ? "Menyimpan..." : "Simpan Pemakaian"}
      </button>

      {status === "error" && errorMessage && <Alert tone="danger">{errorMessage}</Alert>}
    </form>
  );
}
