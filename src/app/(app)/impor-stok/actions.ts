"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getSession } from "@/lib/session";
import { readSheet } from "@/lib/spreadsheet";
import {
  FIELDS,
  MAX_STOCK_IMPORT_ROWS,
  mapHeaders,
  summarizeChecked,
  toRawRows,
  type CheckSummary,
  type CheckedRow,
  type Field,
  type RawRow,
} from "@/lib/stock-import";
import { checkRows } from "./check";

type Result<T> = ({ ok: true } & T) | { ok: false; error: string };

const NOT_MASTER = "Hanya master yang dapat mengimpor stok.";

async function requireMaster() {
  const session = await getSession();
  return session.profile?.role === "master" ? session : null;
}

/** Reads and checks the file; writes nothing. */
export async function checkStockFile(
  formData: FormData,
): Promise<Result<{ rows: RawRow[]; checked: CheckedRow[]; summary: CheckSummary }>> {
  const session = await requireMaster();
  if (!session) return { ok: false, error: NOT_MASTER };

  // raw: numbers and dates as stored, not as Excel formats them.
  const sheet = await readSheet(formData.get("file"), { raw: true });
  if (!sheet.ok) return sheet;
  if (sheet.rows.length < 2)
    return { ok: false, error: "File tidak berisi data (butuh baris judul kolom dan minimal satu baris data)." };

  const [header, ...body] = sheet.rows;
  const { column, missing } = mapHeaders(header.cells);
  if (missing.length)
    return {
      ok: false,
      error: `Kolom wajib tidak ditemukan di baris pertama: ${missing.join(", ")}. Gunakan templat dari tombol "Unduh templat".`,
    };
  if (body.length > MAX_STOCK_IMPORT_ROWS)
    return { ok: false, error: `Terlalu banyak baris (${body.length}); maksimal ${MAX_STOCK_IMPORT_ROWS} per impor.` };

  const rows = toRawRows(body, column);
  try {
    const { checked } = await checkRows(session.supabase, rows);
    return { ok: true, rows, checked, summary: summarizeChecked(checked) };
  } catch (e) {
    return { ok: false, error: `Gagal memeriksa data: ${e instanceof Error ? e.message : "kesalahan tidak dikenal"}` };
  }
}

const rowSchema = z.object({
  line: z.number().int().min(0).max(1_000_000),
  ...(Object.fromEntries((Object.keys(FIELDS) as Field[]).map((f) => [f, z.string().max(300)])) as Record<
    Field,
    z.ZodString
  >),
});
const inputSchema = z.object({
  fileName: z.string().max(200),
  acknowledged: z.boolean(),
  rows: z.array(rowSchema).min(1).max(MAX_STOCK_IMPORT_ROWS),
});

/**
 * Records every row as a transaction, all or nothing. The rows are checked
 * again against the stock as it is now, so a change since the preview (or a
 * tampered request) can't push stock below zero.
 */
export async function applyStockImport(input: unknown): Promise<Result<{ count: number }>> {
  const session = await requireMaster();
  if (!session) return { ok: false, error: NOT_MASTER };
  const parsed = inputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Data impor tidak valid." };
  const { rows, fileName, acknowledged } = parsed.data;

  let result;
  try {
    result = await checkRows(session.supabase, rows);
  } catch (e) {
    return { ok: false, error: `Gagal memeriksa data: ${e instanceof Error ? e.message : "kesalahan tidak dikenal"}` };
  }

  const { checked, inserts } = result;
  const summary = summarizeChecked(checked);
  if (summary.errors)
    return { ok: false, error: `Masih ada ${summary.errors} baris bermasalah. Stok atau data berubah sejak pemeriksaan; unggah ulang file untuk memeriksa lagi.` };
  if (summary.warnings && !acknowledged)
    return { ok: false, error: "Ada transaksi yang mungkin sudah pernah diimpor. Centang konfirmasi untuk melanjutkan." };

  const note = `Impor Excel: ${fileName}`.slice(0, 200);
  const records = inserts.map((r) => ({ ...r!, note }));

  // One insert, so if the database rejects any row none of them are recorded.
  const { error } = await session.supabase.from("stock_transaction").insert(records);
  if (error) return { ok: false, error: `Tidak ada data yang tersimpan. ${error.message}` };

  revalidatePath("/stok");
  revalidatePath("/riwayat");
  revalidatePath("/dashboard");
  return { ok: true, count: records.length };
}
