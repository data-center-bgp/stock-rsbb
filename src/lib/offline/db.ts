import Dexie, { type EntityTable } from "dexie";
import type { Distributor, HospitalUnit, InventoryDetail, StockTransactionType } from "@/lib/types";

// Queued writes made while offline, flushed to Supabase on reconnect.
// Append-only inserts only — no edits to existing rows — so sync never
// needs merge/conflict handling, just "send what's queued".

export type QueuedStockTransaction = {
  local_id: string; // client-generated UUID, becomes id_transaction on sync
  id_inventory: number;
  type: StockTransactionType;
  quantity: number;
  transaction_date: string;
  id_distributor: number | null;
  id_hospital_unit: number | null;
  batch_number: string | null;
  expiry_date: string | null;
  stok_awal?: number | null; // starting stock sent with a unit's first Pemakaian (0021)
  created_at: string;
  // IndexedDB keys can't be boolean, so this is indexed as 0 (pending) / 1 (synced).
  synced: 0 | 1;
};

export type QueuedOpnameCount = {
  local_id: string; // client-generated UUID, becomes id_opname_count on sync
  id_opname_session: string;
  id_inventory: number;
  system_qty_snapshot: number;
  counted_qty: number;
  created_at: string;
  synced: 0 | 1;
};

// Cached lookup so a QR scan resolves to item info even with no signal.
// Synced from Supabase on login and periodically while online. no_record:
// whether the item had no transaction or count when it was last seen online
// (unknown for items cached before it was stored).
export type CachedInventory = InventoryDetail & { no_record?: boolean };

class OfflineDB extends Dexie {
  stockTransactions!: EntityTable<QueuedStockTransaction, "local_id">;
  opnameCounts!: EntityTable<QueuedOpnameCount, "local_id">;
  inventoryCache!: EntityTable<CachedInventory, "id_inventory">;
  // Dropdown lists for the Mutasi form, so it still works without signal.
  distributors!: EntityTable<Distributor, "id_distributor">;
  hospitalUnits!: EntityTable<HospitalUnit, "id_hospital_unit">;

  constructor() {
    super("stock-rsbb-offline");
    this.version(1).stores({
      stockTransactions: "local_id, synced",
      opnameCounts: "local_id, synced",
      inventoryCache: "id_inventory, qr_token",
    });
    this.version(2).stores({
      distributors: "id_distributor",
      hospitalUnits: "id_hospital_unit",
    });
  }
}

export const offlineDb = new OfflineDB();
