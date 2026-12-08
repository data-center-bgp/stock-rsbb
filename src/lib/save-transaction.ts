import { createClient } from "@/lib/supabase/client";
import { offlineDb } from "@/lib/offline/db";
import type { StockTransactionType } from "@/lib/types";

export type NewStockTransaction = {
  id_inventory: number;
  type: StockTransactionType;
  quantity: number;
  transaction_date: string;
  id_distributor: number | null;
  id_hospital_unit: number | null;
  batch_number: string | null;
  expiry_date: string | null;
  /** Unit Pemakaian of an item with no record yet: the stock before this use (0021). */
  stok_awal?: number | null;
};

export type SaveResult = { status: "saved" | "queued" } | { status: "error"; message: string };

// Leaves stok_awal out unless it is set, so ordinary rows look as they did before 0021.
export function withoutEmptyStart<T extends { stok_awal?: number | null }>(record: T) {
  const { stok_awal, ...rest } = record;
  return stok_awal == null ? rest : { ...rest, stok_awal };
}

// Saves a Mutasi / Pemakaian row, or queues it on this device when there's no
// signal (flushed by lib/offline/sync.ts).
export async function saveStockTransaction(record: NewStockTransaction): Promise<SaveResult> {
  const localId = crypto.randomUUID();

  if (navigator.onLine) {
    const { error } = await createClient()
      .from("stock_transaction")
      .insert({ id_transaction: localId, ...withoutEmptyStart(record) });
    if (!error) return { status: "saved" };
    // Only a failed request (lost signal mid-save) belongs in the offline
    // queue; a database rejection would just fail again on sync.
    if (!/fetch|network/i.test(error.message)) {
      return { status: "error", message: `Gagal menyimpan: ${error.message}` };
    }
  }

  await offlineDb.stockTransactions.add({
    local_id: localId,
    ...record,
    created_at: new Date().toISOString(),
    synced: 0,
  });
  return { status: "queued" };
}
