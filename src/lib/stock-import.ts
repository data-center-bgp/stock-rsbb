// Bulk stock import: one spreadsheet row = one Mutasi / Pemakaian transaction,
// exactly what the Mutasi and Pemakaian forms record one at a time. Pure
// helpers shared by the server check and the page (no database access here).

import type { StockTransactionType } from "@/lib/types";

export const MAX_STOCK_IMPORT_ROWS = 2000;

/** The transaction types an import may record, with the words a sheet may use for each. */
export const IMPORT_TYPES: {
  value: StockTransactionType;
  label: string;
  kind: "farmasi" | "unit";
  direction: "in" | "out";
  needs: "distributor" | "unit" | "none";
  aliases: string[];
}[] = [
  { value: "in_receipt", label: "Penerimaan Barang", kind: "farmasi", direction: "in", needs: "distributor", aliases: ["penerimaan", "terima"] },
  { value: "in_unit_return", label: "Retur dari Unit", kind: "farmasi", direction: "in", needs: "unit", aliases: ["returdariunit", "returunit"] },
  { value: "out_unit_delivery", label: "Pengiriman ke Unit", kind: "farmasi", direction: "out", needs: "unit", aliases: ["pengiriman", "kirimkeunit", "pengirimanunit"] },
  { value: "out_distributor_return", label: "Retur ke Distributor", kind: "farmasi", direction: "out", needs: "distributor", aliases: ["returkedistributor", "returdistributor"] },
  { value: "out_disposal", label: "Pemusnahan", kind: "farmasi", direction: "out", needs: "none", aliases: ["musnah"] },
  { value: "out_usage", label: "Pemakaian", kind: "unit", direction: "out", needs: "none", aliases: ["pakai", "pemakaianunit"] },
];

/** Lower-case letters and digits only, so "Jenis  Mutasi", "jenis_mutasi" and "JENIS-MUTASI" compare equal. */
export function normalizeKey(text: string) {
  return text.toLowerCase().replace(/[^a-z0-9]/g, "");
}

/** Lower-cased with single spaces: how names are compared. */
export function normalizeName(text: string) {
  return text.toLowerCase().replace(/\s+/g, " ").trim();
}

export function findImportType(text: string) {
  const key = normalizeKey(text);
  if (!key) return undefined;
  return IMPORT_TYPES.find(
    (t) => normalizeKey(t.label) === key || normalizeKey(t.value) === key || t.aliases.includes(key),
  );
}

// What each field of a row is called in the sheet's header (normalized with
// normalizeKey), so a file exported from the hospital system works as it is.
export const FIELDS = {
  id_inventory: ["idinventory"],
  id_gudang: ["idgudang"],
  id_barang: ["idbarang"],
  inventori: ["inventori", "gudang", "namagudang", "inventory"],
  barang: ["barang", "nama", "namabarang", "item", "namaitem"],
  lokasi: ["lokasi", "namalokasi", "lokasipenyimpanan"],
  jenis: ["jenismutasi", "jenis", "mutasi", "tipe"],
  jumlah: ["jumlah", "qty", "quantity", "kuantitas"],
  tanggal: ["tanggal", "tgl", "tanggaltransaksi"],
  distributor: ["distributor"],
  unit: ["unit", "unittujuan", "unitasal", "unittujuanasal", "unitasaltujuan"],
  batch: ["batch", "nobatch", "nomorbatch", "batchnumber"],
  kedaluwarsa: ["kedaluwarsa", "kadaluarsa", "expired", "expiry", "expireddate", "tanggalkedaluwarsa", "tglkedaluwarsa", "ed"],
} as const;

export type Field = keyof typeof FIELDS;

/** One row of the file as text, with its row number in the file. */
export type RawRow = { line: number } & Record<Field, string>;

/** Which sheet column holds each field (absent: not in the sheet), plus what's missing. */
export function mapHeaders(headers: string[]) {
  const column: Partial<Record<Field, number>> = {};
  headers.forEach((header, i) => {
    const key = normalizeKey(header);
    for (const field of Object.keys(FIELDS) as Field[]) {
      if (column[field] === undefined && (FIELDS[field] as readonly string[]).includes(key)) column[field] = i;
    }
  });

  const missing: string[] = [];
  if (column.jenis === undefined) missing.push("Jenis Mutasi");
  if (column.jumlah === undefined) missing.push("Jumlah");
  if (column.id_inventory === undefined) {
    if (column.inventori === undefined && column.id_gudang === undefined) missing.push("Inventori");
    if (column.barang === undefined && column.id_barang === undefined) missing.push("Barang");
  }
  return { column, missing };
}

export function toRawRows(rows: { line: number; cells: string[] }[], column: Partial<Record<Field, number>>): RawRow[] {
  return rows.map(({ line, cells }) => {
    const row = { line } as RawRow;
    for (const field of Object.keys(FIELDS) as Field[]) {
      const i = column[field];
      row[field] = i === undefined ? "" : (cells[i] ?? "").replace(/\s+/g, " ").trim();
    }
    return row;
  });
}

function isRealDate(y: number, m: number, d: number) {
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

/** YYYY-MM-DD, or DD/MM/YYYY (also - and .), as a YYYY-MM-DD string; null if it isn't a real date. */
export function parseDate(text: string): string | null {
  const t = text.trim();
  let y: number, m: number, d: number;
  let match = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T ].*)?$/.exec(t);
  if (match) [y, m, d] = [Number(match[1]), Number(match[2]), Number(match[3])];
  else if ((match = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(t))) [d, m, y] = [Number(match[1]), Number(match[2]), Number(match[3])];
  else return null;
  if (!isRealDate(y, m, d)) return null;
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

/** A whole number above zero; plain digits only, so "1.000" is never read as 1. */
export function parseQuantity(text: string): number | null {
  const t = text.trim();
  if (!/^\d{1,9}$/.test(t)) return null;
  const n = Number(t);
  return n > 0 ? n : null;
}

export type RowStatus = "ok" | "warning" | "error";

/** What the page shows for each row of the file. */
export type CheckedRow = {
  line: number;
  status: RowStatus;
  message: string;
  inventori: string;
  barang: string;
  lokasi: string;
  jenis: string;
  direction: "in" | "out" | null;
  jumlah: number | null;
  tanggal: string;
  detail: string;
  satuan: string;
  /** Stock of this inventory before and after the row, going down the file. */
  before: number | null;
  after: number | null;
};

export type CheckSummary = {
  total: number;
  ok: number;
  warnings: number;
  errors: number;
  inCount: number;
  outCount: number;
};

export function summarizeChecked(rows: CheckedRow[]): CheckSummary {
  const valid = rows.filter((r) => r.status !== "error");
  return {
    total: rows.length,
    ok: rows.filter((r) => r.status === "ok").length,
    warnings: rows.filter((r) => r.status === "warning").length,
    errors: rows.filter((r) => r.status === "error").length,
    inCount: valid.filter((r) => r.direction === "in").length,
    outCount: valid.filter((r) => r.direction === "out").length,
  };
}
