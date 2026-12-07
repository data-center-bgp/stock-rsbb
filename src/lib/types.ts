// Mirrors the ERD in the PRD doc. Keep in sync with supabase/migrations/0001_init.sql.

export type Producer = {
  id_produsen: number;
  nama: string;
};

export type Item = {
  id_barang: number;
  nama: string;
  id_produsen: number;
  satuan_jual: string;
};

// farmasi: pharmacy inventory (Mutasi + Opname). unit: a hospital unit's own
// stock: Pemakaian + Opname, fed by the pharmacy's deliveries and returns
// (0010_unit_inventories.sql, 0013_unit_usage.sql).
export type UnitKind = "farmasi" | "unit";

export type Unit = {
  id_gudang: number;
  nama_gudang: string;
  kind: UnitKind;
};

export type Location = {
  id_lokasi: number;
  id_gudang: number;
  nama_lokasi: string;
};

export type Inventory = {
  id_inventory: number;
  id_barang: number;
  id_gudang: number;
  id_lokasi: number;
  qr_token: string;
  harga_pokok_jual: number;
  harga_pokok: number;
  quantity_awal: number;
  current_qty: number;
};

// Pharmacy "Mutasi" types (0006_mutasi.sql), then the hospital units' own
// (0012/0013): staff record Pemakaian; the other two are written by the
// database when the pharmacy delivers to / takes a return from the unit.
export type StockTransactionType =
  | "in_receipt" // Penerimaan Barang: distributor, batch, expiry
  | "in_unit_return" // Retur dari Unit: hospital unit
  | "out_unit_delivery" // Pengiriman ke Unit: hospital unit
  | "out_distributor_return" // Retur ke Distributor: distributor, batch, expiry
  | "out_disposal" // Pemusnahan: date + quantity only
  | "out_usage" // Pemakaian (unit): date + quantity only
  | "in_pharmacy_delivery" // Penerimaan dari Farmasi (unit), automatic
  | "out_pharmacy_return" // Retur ke Farmasi (unit), automatic
  | "in_adjustment" // Penyesuaian (+): written when finance approves (0017/0018)
  | "out_adjustment"; // Penyesuaian (−)

export type StockTransaction = {
  id_transaction: string;
  id_inventory: number;
  type: StockTransactionType;
  quantity: number;
  transaction_date: string; // YYYY-MM-DD, the date staff enter
  id_distributor: number | null;
  id_hospital_unit: number | null;
  batch_number: string | null;
  expiry_date: string | null;
  transfer_group_id: string | null;
  note: string | null;
  created_by: string;
  created_at: string;
  synced_offline: boolean;
};

export type Distributor = { id_distributor: number; nama: string; is_active: boolean };
export type HospitalUnit = { id_hospital_unit: number; nama: string; is_active: boolean };

export type OpnameSessionStatus = "in_progress" | "completed";

export type OpnameSession = {
  id_opname_session: string;
  id_gudang: number;
  opname_date: string;
  status: OpnameSessionStatus;
  created_by: string;
  created_at: string;
};

export type OpnameCount = {
  id_opname_count: string;
  id_opname_session: string;
  id_inventory: number;
  system_qty_snapshot: number;
  counted_qty: number;
  selisih: number;
  created_by: string;
  created_at: string;
};

// master: everything + user management; manager: read-only, all units;
// finance: like a manager, and approves stock adjustments (0018);
// staff: read/write own unit only. null = signed in, not approved yet.
// Enforced by RLS in 0005_roles_and_access.sql — the UI only follows it.
export type ProfileRole = "master" | "manager" | "finance" | "staff";

export type Profile = {
  id: string; // = auth.users.id
  email: string;
  full_name: string | null;
  role: ProfileRole | null;
  id_gudang: number | null; // staff's unit, set by a master
  created_at: string;
  updated_at: string;
};

// Item + Inventory + Unit + Location joined — what the /i/[token] scan screen shows.
export type InventoryDetail = Inventory & {
  item: Pick<Item, "nama" | "satuan_jual">;
  // kind is optional: items cached offline before 0010 don't have it (= farmasi).
  unit: Pick<Unit, "nama_gudang"> & { kind?: UnitKind };
  location: Pick<Location, "nama_lokasi">;
};
