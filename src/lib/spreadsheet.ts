// Reading an uploaded .xlsx / .csv into rows of text, shared by the Data
// Master list import and the stock import. Server-side only (exceljs).

import ExcelJS from "exceljs";
import { MAX_UPLOAD_BYTES } from "@/lib/lookup-import";

export type SheetRow = { line: number; cells: string[] };

// Minimal CSV reader: quoted fields, "" escapes, and ";" as the separator when
// the header uses it (Excel's CSV export on Indonesian-locale Windows).
function parseCsv(text: string): string[][] {
  const header = text.split(/\r?\n/, 1)[0];
  const sep = header.split(";").length > header.split(",").length ? ";" : ",";
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;

  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c !== '"') field += c;
      else if (text[i + 1] === '"') {
        field += '"';
        i++;
      } else quoted = false;
    } else if (c === '"') {
      quoted = true;
    } else if (c === sep) {
      row.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += c;
    }
  }
  if (field || row.length) rows.push([...row, field]);
  return rows;
}

// `raw` reads what is stored in a cell instead of how Excel displays it, so a
// number formatted as "1,000" arrives as 1000 and a date as YYYY-MM-DD.
function cellText(cell: ExcelJS.Cell, raw: boolean) {
  if (raw) {
    const v = cell.value;
    const value = v && typeof v === "object" && "result" in v ? v.result : v;
    if (value instanceof Date) return value.toISOString().slice(0, 10);
    if (typeof value === "number") return String(value);
  }
  return cell.text ?? "";
}

async function parseXlsx(buffer: ArrayBuffer, raw: boolean): Promise<SheetRow[]> {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);
  // First sheet that has anything on it.
  const sheet = workbook.worksheets.find((s) => s.actualRowCount > 0);
  if (!sheet) return [];
  const rows: SheetRow[] = [];
  sheet.eachRow({ includeEmpty: false }, (row, line) => {
    const cells: string[] = [];
    for (let c = 1; c <= sheet.columnCount; c++) {
      const cell = row.getCell(c);
      // A merged range repeats its value in every cell; keep it once, in the
      // top-left one (the hospital exports merge each entry over two rows).
      cells.push(cell.isMerged && cell.master !== cell ? "" : cellText(cell, raw));
    }
    rows.push({ line, cells });
  });
  return rows;
}

export type ReadSheetResult = { ok: true; rows: SheetRow[] } | { ok: false; error: string };

/**
 * The non-blank rows of an uploaded file, trimmed, each with its row number in
 * the file (the first one is the header). The hospital exports leave a blank
 * row between entries, so blank rows are dropped.
 */
export async function readSheet(
  file: unknown,
  { raw = false }: { raw?: boolean } = {},
): Promise<ReadSheetResult> {
  if (!(file instanceof File) || file.size === 0) return { ok: false, error: "Pilih file terlebih dahulu." };
  if (file.size > MAX_UPLOAD_BYTES) return { ok: false, error: "File terlalu besar (maksimal 3 MB)." };

  const name = file.name.toLowerCase();
  let table: SheetRow[];
  try {
    if (name.endsWith(".xlsx")) table = await parseXlsx(await file.arrayBuffer(), raw);
    else if (name.endsWith(".csv"))
      table = parseCsv((await file.text()).replace(/^﻿/, "")).map((cells, i) => ({ line: i + 1, cells }));
    else return { ok: false, error: "Format tidak didukung. Gunakan file .xlsx atau .csv (file .xls: simpan ulang sebagai .xlsx)." };
  } catch {
    return { ok: false, error: "File tidak dapat dibaca. Pastikan file tidak rusak atau terkunci kata sandi." };
  }

  const rows = table
    .map(({ line, cells }) => ({ line, cells: cells.map((c) => c.trim()) }))
    .filter((r) => r.cells.some(Boolean));
  return { ok: true, rows };
}
