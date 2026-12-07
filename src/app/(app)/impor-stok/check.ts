// Checks the rows of a stock import against the database without writing
// anything: which inventory each row means, whether the details its type needs
// are there, and whether the stock would go below zero going down the file.
// The same function runs again, on fresh data, right before the import.

import { todayInAppZone } from "@/lib/dates";
import type { AppSupabaseClient } from "@/lib/supabase/types";
import type { StockTransactionType } from "@/lib/types";
import {
  findImportType,
  normalizeName,
  parseDate,
  parseQuantity,
  type CheckedRow,
  type RawRow,
} from "@/lib/stock-import";

type UnitRec = { id_gudang: number; nama_gudang: string; id_gudang_source: number | null; kind: "farmasi" | "unit" };
type ItemRec = { id_barang: number; nama: string; id_barang_source: number | null; satuan_jual: string };
type InventoryRec = {
  id_inventory: number;
  id_inventory_source: number | null;
  id_barang: number;
  id_gudang: number;
  id_lokasi: number;
  current_qty: number;
};
type LocationRec = { id_lokasi: number; nama_lokasi: string };
type LookupRec = { id: number; nama: string; source_id: string | null; is_active: boolean; id_gudang: number | null };

/** A transaction ready to insert. */
export type StockInsert = {
  id_inventory: number;
  type: StockTransactionType;
  quantity: number;
  transaction_date: string;
  id_distributor: number | null;
  id_hospital_unit: number | null;
  batch_number: string | null;
  expiry_date: string | null;
};

const PAGE = 1000;

// PostgREST returns at most ~1000 rows a request, so read a table in pages
// until one comes back empty.
async function fetchAll<T>(
  supabase: AppSupabaseClient,
  table: string,
  columns: string,
  orderBy: string,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  filter?: (query: any) => any,
): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; ) {
    let query = supabase.from(table).select(columns).order(orderBy).range(from, from + PAGE - 1);
    if (filter) query = filter(query);
    const { data, error } = await query;
    if (error) throw new Error(`${table}: ${error.message}`);
    if (!data?.length) break;
    rows.push(...(data as T[]));
    from += data.length;
  }
  return rows;
}

async function loadReference(supabase: AppSupabaseClient) {
  const [units, items, inventory, locations, distributors, hospitalUnits] = await Promise.all([
    fetchAll<UnitRec>(supabase, "unit", "id_gudang, nama_gudang, id_gudang_source, kind", "id_gudang"),
    fetchAll<ItemRec>(supabase, "item", "id_barang, nama, id_barang_source, satuan_jual", "id_barang"),
    fetchAll<InventoryRec>(
      supabase,
      "inventory",
      "id_inventory, id_inventory_source, id_barang, id_gudang, id_lokasi, current_qty",
      "id_inventory",
    ),
    fetchAll<LocationRec>(supabase, "location", "id_lokasi, nama_lokasi", "id_lokasi"),
    fetchAll<{ id_distributor: number; nama: string; source_id: string | null; is_active: boolean }>(
      supabase,
      "distributor",
      "id_distributor, nama, source_id, is_active",
      "id_distributor",
    ),
    fetchAll<{ id_hospital_unit: number; nama: string; source_id: string | null; is_active: boolean; id_gudang: number | null }>(
      supabase,
      "hospital_unit",
      "id_hospital_unit, nama, source_id, is_active, id_gudang",
      "id_hospital_unit",
    ),
  ]);

  const lookup = <R extends { nama: string; source_id: string | null; is_active: boolean }>(
    list: R[],
    id: (r: R) => number,
    gudang: (r: R) => number | null,
  ): LookupRec[] =>
    list.map((r) => ({ id: id(r), nama: r.nama, source_id: r.source_id, is_active: r.is_active, id_gudang: gudang(r) }));

  const group = <K, V>(list: V[], key: (v: V) => K | null) => {
    const map = new Map<K, V[]>();
    for (const v of list) {
      const k = key(v);
      if (k !== null) map.set(k, [...(map.get(k) ?? []), v]);
    }
    return map;
  };

  return {
    units,
    items,
    inventory,
    unitById: new Map(units.map((u) => [u.id_gudang, u])),
    itemById: new Map(items.map((i) => [i.id_barang, i])),
    unitsByName: group(units, (u) => normalizeName(u.nama_gudang)),
    unitsBySource: group(units, (u) => u.id_gudang_source),
    itemsByName: group(items, (i) => normalizeName(i.nama)),
    itemsBySource: group(items, (i) => i.id_barang_source),
    inventoryBySource: group(inventory, (i) => i.id_inventory_source),
    inventoryByGudang: group(inventory, (i) => i.id_gudang),
    locationName: new Map(locations.map((l) => [l.id_lokasi, l.nama_lokasi])),
    distributors: lookup(distributors, (r) => r.id_distributor, () => null),
    hospitalUnits: lookup(hospitalUnits, (r) => r.id_hospital_unit, (r) => r.id_gudang),
  };
}

type Reference = Awaited<ReturnType<typeof loadReference>>;

function findLookup(list: LookupRec[], text: string) {
  const byName = list.filter((r) => normalizeName(r.nama) === normalizeName(text));
  if (byName.length) return byName;
  return list.filter((r) => r.source_id !== null && r.source_id === text);
}

function digits(text: string) {
  return /^\d{1,9}$/.test(text) ? Number(text) : null;
}

type RowCheck =
  | { error: string }
  | { inventory: InventoryRec; unit: UnitRec; item: ItemRec };

// Which inventory (item, in a unit, in a location) a row means.
function resolveInventory(row: RawRow, ref: Reference): RowCheck {
  let candidates: InventoryRec[];
  if (row.id_inventory) {
    candidates = ref.inventoryBySource.get(digits(row.id_inventory) ?? -1) ?? [];
    if (!candidates.length) return { error: `ID Inventory ${row.id_inventory} tidak ditemukan.` };
  } else {
    // Inventory (gudang): by name, else by the hospital system's ID.
    let units: UnitRec[] = [];
    if (row.inventori) {
      units = ref.unitsByName.get(normalizeName(row.inventori)) ?? [];
      if (!units.length) return { error: `Inventori "${row.inventori}" tidak ditemukan.` };
    } else if (row.id_gudang) {
      units = ref.unitsBySource.get(digits(row.id_gudang) ?? -1) ?? [];
      if (!units.length) return { error: `ID Gudang ${row.id_gudang} tidak ditemukan.` };
    }
    if (units.length > 1) return { error: `Nama inventori "${row.inventori}" dipakai lebih dari satu; isi kolom ID Gudang.` };
    const unit = units[0];
    if (!unit) return { error: "Inventori kosong." };

    // Item: by the hospital system's ID, else by name.
    let items: ItemRec[] = [];
    if (row.id_barang) {
      items = ref.itemsBySource.get(digits(row.id_barang) ?? -1) ?? [];
      if (!items.length) return { error: `ID Barang ${row.id_barang} tidak ditemukan.` };
    } else if (row.barang) {
      items = ref.itemsByName.get(normalizeName(row.barang)) ?? [];
      if (!items.length) return { error: `Barang "${row.barang}" tidak ditemukan.` };
    } else {
      return { error: "Barang kosong." };
    }

    const wanted = new Set(items.map((it) => it.id_barang));
    candidates = (ref.inventoryByGudang.get(unit.id_gudang) ?? []).filter((i) => wanted.has(i.id_barang));
    if (!candidates.length)
      return {
        error: `"${items[0].nama}" belum ada di ${unit.nama_gudang}.${unit.kind === "unit" ? " Minta unit melakukan stock opname dulu." : ""}`,
      };
  }

  if (row.lokasi) {
    const lokasi = normalizeName(row.lokasi);
    candidates = candidates.filter((i) => normalizeName(ref.locationName.get(i.id_lokasi) ?? "") === lokasi);
    if (!candidates.length) return { error: `Lokasi "${row.lokasi}" tidak ditemukan untuk barang ini.` };
  }
  if (candidates.length > 1) {
    const items = new Set(candidates.map((c) => c.id_barang));
    return {
      error:
        items.size > 1
          ? "Nama barang dipakai lebih dari satu; isi kolom ID Barang."
          : "Barang ini ada di beberapa lokasi; isi kolom Lokasi.",
    };
  }

  const inventory = candidates[0];
  const unit = ref.unitById.get(inventory.id_gudang)!;
  const item = ref.itemById.get(inventory.id_barang)!;

  // Names given alongside an ID Inventory must agree with it.
  if (row.id_inventory) {
    if (row.inventori && normalizeName(unit.nama_gudang) !== normalizeName(row.inventori))
      return { error: `ID Inventory ${row.id_inventory} milik ${unit.nama_gudang}, bukan "${row.inventori}".` };
    if (row.barang && normalizeName(item.nama) !== normalizeName(row.barang))
      return { error: `ID Inventory ${row.id_inventory} adalah "${item.nama}", bukan "${row.barang}".` };
  }
  return { inventory, unit, item };
}

/**
 * Checks every row. `inserts[i]` is the transaction for `checked[i]`, or null
 * if that row has an error.
 */
export async function checkRows(supabase: AppSupabaseClient, rows: RawRow[]) {
  const ref = await loadReference(supabase);
  const today = todayInAppZone();

  // Stock as it stands after the rows above, per inventory. A unit's stock
  // that doesn't exist yet (first delivery of an item) is keyed by unit + item.
  const stock = new Map<string, number>();
  const stockKey = (inv: InventoryRec | undefined, gudang: number, barang: number) =>
    inv ? `inv:${inv.id_inventory}` : `new:${gudang}:${barang}`;
  const stockOf = (key: string, inv: InventoryRec | undefined) => stock.get(key) ?? inv?.current_qty ?? 0;

  // The unit inventory a delivery or return reaches (what mirror_unit_transaction
  // finds: the unit's lowest-numbered inventory for the item).
  const unitInventory = (gudang: number, barang: number) =>
    ref.inventoryByGudang.get(gudang)?.find((i) => i.id_barang === barang);

  const checked: CheckedRow[] = [];
  const inserts: (StockInsert | null)[] = [];

  for (const row of rows) {
    const out: CheckedRow = {
      line: row.line,
      status: "error",
      message: "",
      inventori: row.inventori || row.id_gudang,
      barang: row.barang || row.id_barang,
      lokasi: row.lokasi,
      jenis: row.jenis,
      direction: null,
      jumlah: null,
      tanggal: row.tanggal,
      detail: "",
      satuan: "",
      before: null,
      after: null,
    };
    const fail = (message: string) => {
      out.message = message;
      checked.push(out);
      inserts.push(null);
    };

    const type = findImportType(row.jenis);
    if (!row.jenis) {
      fail("Jenis Mutasi kosong.");
      continue;
    }
    if (!type) {
      fail(`Jenis Mutasi "${row.jenis}" tidak dikenal.`);
      continue;
    }
    out.jenis = type.label;
    out.direction = type.direction;

    const quantity = parseQuantity(row.jumlah);
    if (quantity === null) {
      fail(row.jumlah ? `Jumlah "${row.jumlah}" harus bilangan bulat lebih dari 0.` : "Jumlah kosong.");
      continue;
    }
    out.jumlah = quantity;

    const resolved = resolveInventory(row, ref);
    if ("error" in resolved) {
      fail(resolved.error);
      continue;
    }
    const { inventory, unit, item } = resolved;
    out.inventori = unit.nama_gudang;
    out.barang = item.nama;
    out.lokasi = ref.locationName.get(inventory.id_lokasi) ?? "";
    out.satuan = item.satuan_jual;

    if (type.kind !== unit.kind) {
      fail(
        type.kind === "unit"
          ? `${type.label} hanya untuk inventori unit rumah sakit, bukan ${unit.nama_gudang}.`
          : `${type.label} hanya untuk inventori farmasi. Inventori unit hanya mencatat Pemakaian.`,
      );
      continue;
    }

    let tanggal = today;
    if (row.tanggal) {
      const parsed = parseDate(row.tanggal);
      if (!parsed) {
        fail(`Tanggal "${row.tanggal}" tidak valid (gunakan YYYY-MM-DD atau DD/MM/YYYY).`);
        continue;
      }
      tanggal = parsed;
    }
    if (tanggal > today) {
      fail("Tanggal tidak boleh di masa depan.");
      continue;
    }
    out.tanggal = tanggal;

    let id_distributor: number | null = null;
    let id_hospital_unit: number | null = null;
    let batch_number: string | null = null;
    let expiry_date: string | null = null;
    const details: string[] = [];
    let hospitalUnit: LookupRec | undefined;

    if (type.needs === "distributor") {
      if (!row.distributor) {
        fail("Distributor kosong.");
        continue;
      }
      const found = findLookup(ref.distributors, row.distributor);
      if (found.length !== 1) {
        fail(found.length ? `Distributor "${row.distributor}" ganda.` : `Distributor "${row.distributor}" tidak ditemukan di Data Master.`);
        continue;
      }
      if (!found[0].is_active) {
        fail(`Distributor "${found[0].nama}" nonaktif.`);
        continue;
      }
      if (!row.batch) {
        fail("Batch kosong.");
        continue;
      }
      const expiry = row.kedaluwarsa ? parseDate(row.kedaluwarsa) : null;
      if (!expiry) {
        fail(row.kedaluwarsa ? `Kedaluwarsa "${row.kedaluwarsa}" tidak valid.` : "Tanggal kedaluwarsa kosong.");
        continue;
      }
      id_distributor = found[0].id;
      batch_number = row.batch;
      expiry_date = expiry;
      details.push(found[0].nama, `Batch ${row.batch}`, `ED ${expiry}`);
    } else if (type.needs === "unit") {
      if (!row.unit) {
        fail(type.value === "in_unit_return" ? "Unit asal kosong." : "Unit tujuan kosong.");
        continue;
      }
      const found = findLookup(ref.hospitalUnits, row.unit);
      if (found.length !== 1) {
        fail(found.length ? `Unit "${row.unit}" ganda.` : `Unit "${row.unit}" tidak ditemukan di Data Master.`);
        continue;
      }
      if (!found[0].is_active) {
        fail(`Unit "${found[0].nama}" nonaktif.`);
        continue;
      }
      hospitalUnit = found[0];
      id_hospital_unit = found[0].id;
      details.push(found[0].nama);
    }
    out.detail = details.join(" · ");

    // Stock going down the file ---------------------------------------------
    const key = stockKey(inventory, inventory.id_gudang, inventory.id_barang);
    const before = stockOf(key, inventory);
    const delta = type.direction === "in" ? quantity : -quantity;
    if (before + delta < 0) {
      out.before = before;
      fail(
        `Jumlah melebihi stok sistem (${before} ${item.satuan_jual}${before !== inventory.current_qty ? ", setelah baris di atasnya" : ""}). Lakukan stock opname jika stok fisik berbeda.`,
      );
      continue;
    }

    // The unit's side of a delivery or return, written by the database.
    let unitSide: { key: string; before: number; after: number } | null = null;
    const unitGudang = hospitalUnit?.id_gudang ?? null;
    const unitIsInventory = unitGudang !== null && ref.unitById.get(unitGudang)?.kind === "unit";
    if (hospitalUnit && unitIsInventory) {
      const unitInv = unitInventory(unitGudang!, inventory.id_barang);
      const unitKey = stockKey(unitInv, unitGudang!, inventory.id_barang);
      const unitBefore = stockOf(unitKey, unitInv);
      if (type.value === "in_unit_return") {
        if (!unitInv && !stock.has(unitKey)) {
          fail(`"${item.nama}" belum tercatat di stok ${hospitalUnit.nama}. Minta unit melakukan stock opname dulu.`);
          continue;
        }
        if (quantity > unitBefore) {
          fail(`Jumlah melebihi stok di ${hospitalUnit.nama} (${unitBefore} tersedia).`);
          continue;
        }
      }
      unitSide = {
        key: unitKey,
        before: unitBefore,
        after: unitBefore + (type.value === "out_unit_delivery" ? quantity : -quantity),
      };
    }

    stock.set(key, before + delta);
    if (unitSide) stock.set(unitSide.key, unitSide.after);

    out.status = "ok";
    out.before = before;
    out.after = before + delta;
    if (unitSide && hospitalUnit) {
      out.message = `Stok ${hospitalUnit.nama} ikut ${type.value === "out_unit_delivery" ? "bertambah" : "berkurang"} (${unitSide.before} → ${unitSide.after}).`;
    }
    checked.push(out);
    inserts.push({
      id_inventory: inventory.id_inventory,
      type: type.value,
      quantity,
      transaction_date: tanggal,
      id_distributor,
      id_hospital_unit,
      batch_number,
      expiry_date,
    });
  }

  await flagRepeats(supabase, checked, inserts);
  return { checked, inserts };
}

// An identical transaction already in the system usually means this file (or
// part of it) was imported before. Not an error: stock can really move in the
// same amount twice in a day, so it only asks for a second look.
async function flagRepeats(supabase: AppSupabaseClient, checked: CheckedRow[], inserts: (StockInsert | null)[]) {
  const valid = inserts.filter((i): i is StockInsert => i !== null);
  if (!valid.length) return;

  const dates = valid.map((i) => i.transaction_date).sort();
  const inventoryIds = [...new Set(valid.map((i) => i.id_inventory))];
  const existing = new Set<string>();
  const signature = (t: StockInsert) =>
    [t.id_inventory, t.type, t.quantity, t.transaction_date, t.id_distributor, t.id_hospital_unit, t.batch_number].join("|");

  // In chunks: the ids go in the request URL.
  for (let i = 0; i < inventoryIds.length; i += 100) {
    const chunk = inventoryIds.slice(i, i + 100);
    const found = await fetchAll<StockInsert>(
      supabase,
      "stock_transaction",
      "id_inventory, type, quantity, transaction_date, id_distributor, id_hospital_unit, batch_number",
      "id_transaction",
      (q) => q.in("id_inventory", chunk).gte("transaction_date", dates[0]).lte("transaction_date", dates[dates.length - 1]),
    );
    for (const t of found) existing.add(signature(t));
  }

  inserts.forEach((insert, i) => {
    if (insert && existing.has(signature(insert))) {
      checked[i].status = "warning";
      checked[i].message = "Transaksi yang sama persis sudah ada di sistem — mungkin sudah pernah diimpor.";
    }
  });
}
