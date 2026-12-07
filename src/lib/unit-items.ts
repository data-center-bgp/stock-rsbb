// Initial item list for the hospital units (Impor Item Unit). A unit's
// inventory starts empty: this fills it from a spreadsheet, one row per item
// the unit holds, optionally with the stock it starts at. Pure helpers shared
// by the server check and the page (no database access here).

import { normalizeKey, normalizeName } from "@/lib/stock-import";

export const MAX_UNIT_ITEM_ROWS = 15000;

// What each column is called in the sheet's header (normalized), so a file
// exported from the hospital system works as it is.
export const UNIT_ITEM_FIELDS = {
  unit: ["inventori", "unit", "gudang", "namagudang", "namaunit", "inventory"],
  barang: ["barang", "namabarang", "nama", "item", "namaitem"],
  idBarang: ["idbarang", "kodebarang"],
  stok: ["stokawal", "stok", "quantityawal", "qtyawal", "qty", "jumlah"],
} as const;

export type UnitItemField = keyof typeof UNIT_ITEM_FIELDS;

/** Column index of each field in the header row (-1 = not there). */
export function mapUnitItemHeaders(header: string[]) {
  const keys = header.map(normalizeKey);
  const column = {} as Record<UnitItemField, number>;
  for (const field of Object.keys(UNIT_ITEM_FIELDS) as UnitItemField[]) {
    column[field] = keys.findIndex((k) => (UNIT_ITEM_FIELDS[field] as readonly string[]).includes(k));
  }
  return column;
}

export type RawItemRow = { line: number; unit: string; barang: string; idBarang: string; stok: string };

export function toRawItemRows(body: { line: number; cells: string[] }[], column: Record<UnitItemField, number>): RawItemRow[] {
  const cell = (cells: string[], field: UnitItemField) => (column[field] >= 0 ? (cells[column[field]] ?? "").trim() : "");
  return body.map(({ line, cells }) => ({
    line,
    unit: cell(cells, "unit"),
    barang: cell(cells, "barang"),
    idBarang: cell(cells, "idBarang"),
    stok: cell(cells, "stok"),
  }));
}

export type ItemRowStatus = "add" | "exists" | "error";

export type CheckedItemRow = {
  line: number;
  status: ItemRowStatus;
  message: string;
  unitName: string;
  itemName: string;
  stok: number;
};

export type ItemSummary = { total: number; add: number; exists: number; errors: number; units: number };

export type UnitRef = { id_gudang: number; nama_gudang: string; kind: string; id_lokasi: number | null };
export type ItemRef = { id_barang: number; nama: string; id_barang_source: number | null };

export type ItemInsert = { id_barang: number; id_gudang: number; id_lokasi: number; quantity_awal: number };

/**
 * Decides every row: add it, skip it because the unit already has the item, or
 * reject it (and say why). `existing` is "idGudang:idBarang" for items the
 * units already hold; `defaultUnit` is the inventory chosen on the page for
 * rows with no Unit column or an empty one.
 */
export function planUnitItems(
  rows: RawItemRow[],
  units: UnitRef[],
  items: ItemRef[],
  existing: Set<string>,
  defaultUnit: number | null,
) {
  const unitByName = new Map(units.map((u) => [normalizeName(u.nama_gudang), u]));
  const unitById = new Map(units.map((u) => [u.id_gudang, u]));
  const itemsByName = new Map<string, ItemRef[]>();
  const itemBySource = new Map<number, ItemRef>();
  for (const it of items) {
    const key = normalizeName(it.nama);
    itemsByName.set(key, [...(itemsByName.get(key) ?? []), it]);
    if (it.id_barang_source !== null) itemBySource.set(it.id_barang_source, it);
  }

  const seen = new Map<string, number>(); // "idGudang:idBarang" -> first line
  const inserts: ItemInsert[] = [];

  const checked = rows.map((row): CheckedItemRow => {
    const fail = (message: string, unitName = row.unit, itemName = row.barang): CheckedItemRow => ({
      line: row.line,
      status: "error",
      message,
      unitName,
      itemName,
      stok: 0,
    });

    // Inventory
    let unit: UnitRef | undefined;
    if (row.unit) {
      unit = unitByName.get(normalizeName(row.unit));
      if (!unit) return fail(`Inventori “${row.unit}” tidak ditemukan di antara inventori unit.`);
    } else if (defaultUnit !== null) {
      unit = unitById.get(defaultUnit);
      if (!unit) return fail("Inventori yang dipilih tidak valid.");
    } else {
      return fail("Inventori kosong. Isi kolom Inventori atau pilih inventori tujuan di atas.", "");
    }
    if (unit.id_lokasi === null) return fail(`${unit.nama_gudang} belum punya lokasi penyimpanan.`, unit.nama_gudang);

    // Item
    let item: ItemRef | undefined;
    if (row.idBarang) {
      const sourceId = /^\d{1,9}$/.test(row.idBarang) ? Number(row.idBarang) : null;
      item = sourceId === null ? undefined : itemBySource.get(sourceId);
      if (!item) return fail(`ID Barang “${row.idBarang}” tidak ada di katalog.`, unit.nama_gudang);
    } else if (row.barang) {
      const matches = itemsByName.get(normalizeName(row.barang)) ?? [];
      if (matches.length === 0) return fail("Barang tidak ditemukan di katalog.", unit.nama_gudang);
      if (matches.length > 1) return fail(`Ada ${matches.length} barang bernama sama di katalog. Isi kolom ID Barang.`, unit.nama_gudang);
      item = matches[0];
    } else {
      return fail("Barang kosong.", unit.nama_gudang, "");
    }

    // Starting stock
    let stok = 0;
    if (row.stok) {
      if (!/^\d{1,9}$/.test(row.stok)) return fail("Stok awal harus bilangan bulat 0 atau lebih.", unit.nama_gudang, item.nama);
      stok = Number(row.stok);
    }

    const key = `${unit.id_gudang}:${item.id_barang}`;
    const earlier = seen.get(key);
    if (earlier !== undefined) return fail(`Barang yang sama sudah ada di baris ${earlier}.`, unit.nama_gudang, item.nama);
    seen.set(key, row.line);

    if (existing.has(key))
      return { line: row.line, status: "exists", message: "Sudah ada di inventori ini; dilewati.", unitName: unit.nama_gudang, itemName: item.nama, stok };

    inserts.push({ id_barang: item.id_barang, id_gudang: unit.id_gudang, id_lokasi: unit.id_lokasi, quantity_awal: stok });
    return { line: row.line, status: "add", message: "", unitName: unit.nama_gudang, itemName: item.nama, stok };
  });

  return { checked, inserts };
}

export function summarizeItems(checked: CheckedItemRow[]): ItemSummary {
  return {
    total: checked.length,
    add: checked.filter((r) => r.status === "add").length,
    exists: checked.filter((r) => r.status === "exists").length,
    errors: checked.filter((r) => r.status === "error").length,
    units: new Set(checked.filter((r) => r.status === "add").map((r) => r.unitName)).size,
  };
}
