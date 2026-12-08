// Initial item list for the hospital units (Impor Item Unit). A unit's
// inventory starts empty: this fills it from a spreadsheet, one row per item
// the unit holds, optionally with the stock it starts at. The catalog may
// start empty too: an item the catalog doesn't have yet is added to it by the
// same import. Pure helpers shared by the server check and the page (no
// database access here).

import { normalizeKey, normalizeName } from "@/lib/stock-import";

export const MAX_UNIT_ITEM_ROWS = 15000;

// What each column is called in the sheet's header (normalized), so a file
// exported from the hospital system works as it is.
export const UNIT_ITEM_FIELDS = {
  unit: ["inventori", "unit", "gudang", "namagudang", "namaunit", "inventory"],
  barang: ["barang", "namabarang", "nama", "item", "namaitem"],
  idBarang: ["idbarang", "kodebarang"],
  stok: ["stokawal", "stok", "quantityawal", "qtyawal", "qty", "jumlah"],
  satuan: ["satuan", "satuanjual"],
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

export type RawItemRow = { line: number; unit: string; barang: string; idBarang: string; stok: string; satuan: string };

export function toRawItemRows(body: { line: number; cells: string[] }[], column: Record<UnitItemField, number>): RawItemRow[] {
  const cell = (cells: string[], field: UnitItemField) => (column[field] >= 0 ? (cells[column[field]] ?? "").trim() : "");
  return body.map(({ line, cells }) => ({
    line,
    unit: cell(cells, "unit"),
    barang: cell(cells, "barang"),
    idBarang: cell(cells, "idBarang"),
    stok: cell(cells, "stok"),
    satuan: cell(cells, "satuan"),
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
  /** The item isn't in the catalog yet; the import adds it. */
  newItem: boolean;
};

export type ItemSummary = { total: number; add: number; exists: number; errors: number; units: number; newItems: number };

export type UnitRef = { id_gudang: number; nama_gudang: string; kind: string; id_lokasi: number | null };
export type ItemRef = { id_barang: number; nama: string; id_barang_source: number | null };

/** A catalog item the import creates. `key` ties it to the inserts that use it. */
export type NewItem = { key: string; nama: string; id_barang_source: number | null; satuan_jual: string };

/** `item` is an existing id_barang, or the key of a NewItem. */
export type ItemInsert = { item: number | string; id_gudang: number; id_lokasi: number; quantity_awal: number };

/** Key of a new item: its hospital ID when the file gives one, else its name. */
export const newItemKey = (sourceId: number | null, nama: string) =>
  sourceId !== null ? `id:${sourceId}` : `nama:${normalizeName(nama)}`;

/**
 * Decides every row: add it, skip it because the unit already has the item, or
 * reject it (and say why). An item that isn't in the catalog (by ID Barang,
 * or by name when there's no ID) becomes a new catalog item, once however many
 * rows name it. `existing` is "idGudang:idBarang" for items the units already
 * hold; `defaultUnit` is the inventory chosen on the page for rows with no
 * Unit column or an empty one.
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

  const seen = new Map<string, number>(); // "idGudang:item" -> first line
  const inserts: ItemInsert[] = [];
  const newItems = new Map<string, NewItem & { line: number }>();
  const newByName = new Map<string, string[]>(); // normalized name -> new item keys

  // The new catalog item a row names, created on first use; a string on failure.
  const addNewItem = (sourceId: number | null, row: RawItemRow): NewItem | string => {
    const key = newItemKey(sourceId, row.barang);
    const earlier = newItems.get(key);
    if (earlier) {
      if (normalizeName(earlier.nama) !== normalizeName(row.barang))
        return `ID Barang “${row.idBarang}” sudah dipakai untuk “${earlier.nama}” di baris ${earlier.line}.`;
      return earlier;
    }
    const created = { key, nama: row.barang.replace(/\s+/g, " "), id_barang_source: sourceId, satuan_jual: row.satuan, line: row.line };
    newItems.set(key, created);
    const name = normalizeName(row.barang);
    newByName.set(name, [...(newByName.get(name) ?? []), key]);
    return created;
  };

  const checked = rows.map((row): CheckedItemRow => {
    const fail = (message: string, unitName = row.unit, itemName = row.barang): CheckedItemRow => ({
      line: row.line,
      status: "error",
      message,
      unitName,
      itemName,
      stok: 0,
      newItem: false,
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

    // Item: from the catalog, or new to it
    let item: { ref: number | string; nama: string; isNew: boolean };
    if (row.idBarang) {
      if (!/^\d{1,9}$/.test(row.idBarang)) return fail(`ID Barang “${row.idBarang}” harus berupa angka.`, unit.nama_gudang);
      const sourceId = Number(row.idBarang);
      const found = itemBySource.get(sourceId);
      if (found) item = { ref: found.id_barang, nama: found.nama, isNew: false };
      else {
        if (!row.barang)
          return fail(`ID Barang “${row.idBarang}” belum ada di katalog. Isi kolom Barang supaya bisa ditambahkan ke katalog.`, unit.nama_gudang);
        const created = addNewItem(sourceId, row);
        if (typeof created === "string") return fail(created, unit.nama_gudang);
        item = { ref: created.key, nama: created.nama, isNew: true };
      }
    } else if (row.barang) {
      const name = normalizeName(row.barang);
      const matches = itemsByName.get(name) ?? [];
      const pending = newByName.get(name) ?? [];
      if (matches.length + pending.length > 1)
        return fail(`Ada ${matches.length + pending.length} barang bernama sama di katalog atau di file. Isi kolom ID Barang.`, unit.nama_gudang);
      if (matches.length === 1) item = { ref: matches[0].id_barang, nama: matches[0].nama, isNew: false };
      else {
        const created = pending.length ? newItems.get(pending[0])! : addNewItem(null, row);
        if (typeof created === "string") return fail(created, unit.nama_gudang);
        item = { ref: created.key, nama: created.nama, isNew: true };
      }
    } else {
      return fail("Barang kosong.", unit.nama_gudang, "");
    }

    // Starting stock
    let stok = 0;
    if (row.stok) {
      if (!/^\d{1,9}$/.test(row.stok)) return fail("Stok awal harus bilangan bulat 0 atau lebih.", unit.nama_gudang, item.nama);
      stok = Number(row.stok);
    }

    const key = `${unit.id_gudang}:${item.ref}`;
    const earlier = seen.get(key);
    if (earlier !== undefined) return fail(`Barang yang sama sudah ada di baris ${earlier}.`, unit.nama_gudang, item.nama);
    seen.set(key, row.line);

    if (existing.has(key))
      return { line: row.line, status: "exists", message: "Sudah ada di inventori ini; dilewati.", unitName: unit.nama_gudang, itemName: item.nama, stok, newItem: false };

    inserts.push({ item: item.ref, id_gudang: unit.id_gudang, id_lokasi: unit.id_lokasi, quantity_awal: stok });
    return {
      line: row.line,
      status: "add",
      message: item.isNew ? "Barang baru; ditambahkan ke katalog." : "",
      unitName: unit.nama_gudang,
      itemName: item.nama,
      stok,
      newItem: item.isNew,
    };
  });

  // Only new items that an accepted row uses (a rejected row's item isn't created).
  const used = new Set(inserts.map((i) => i.item));
  const created: NewItem[] = [...newItems.values()]
    .filter((n) => used.has(n.key))
    .map((n) => ({ key: n.key, nama: n.nama, id_barang_source: n.id_barang_source, satuan_jual: n.satuan_jual }));
  return { checked, inserts, newItems: created };
}

export function summarizeItems(checked: CheckedItemRow[], newItems: NewItem[]): ItemSummary {
  return {
    total: checked.length,
    add: checked.filter((r) => r.status === "add").length,
    exists: checked.filter((r) => r.status === "exists").length,
    errors: checked.filter((r) => r.status === "error").length,
    units: new Set(checked.filter((r) => r.status === "add").map((r) => r.unitName)).size,
    newItems: newItems.length,
  };
}
