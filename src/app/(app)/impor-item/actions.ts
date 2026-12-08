"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getSession } from "@/lib/session";
import { readSheet } from "@/lib/spreadsheet";
import {
  MAX_UNIT_ITEM_ROWS,
  mapUnitItemHeaders,
  newItemKey,
  planUnitItems,
  summarizeItems,
  toRawItemRows,
  type CheckedItemRow,
  type ItemRef,
  type ItemSummary,
  type RawItemRow,
  type UnitRef,
} from "@/lib/unit-items";
import type { AppSupabaseClient } from "@/lib/supabase/types";

type Result<T> = ({ ok: true } & T) | { ok: false; error: string };

const NOT_MASTER = "Hanya master yang dapat mengimpor daftar item unit.";
const PAGE = 1000; // the API returns at most 1000 rows a request

async function requireMaster() {
  const session = await getSession();
  return session.profile?.role === "master" ? session : null;
}

/**
 * Every row of a query, a page at a time, until a page comes back empty (the
 * project's row limit may be lower than PAGE). A short read here would make
 * catalog items look missing, and the import would try to add them again.
 */
async function readAll<T>(page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>) {
  const rows: T[] = [];
  for (let from = 0; ; ) {
    const { data, error } = await page(from, from + PAGE - 1);
    if (error) throw new Error(error.message);
    if (!data?.length) return rows;
    rows.push(...data);
    from += data.length;
  }
}

/** The hospital units (with the location their items go to), the catalog, and what the units already hold. */
async function loadReference(supabase: AppSupabaseClient) {
  const unitRows = await readAll<{ id_gudang: number; nama_gudang: string; kind: string; location: { id_lokasi: number }[] }>((a, b) =>
    supabase.from("unit").select("id_gudang, nama_gudang, kind, location(id_lokasi)").eq("kind", "unit").order("id_gudang").range(a, b),
  );
  const units: UnitRef[] = unitRows.map((u) => ({
    id_gudang: u.id_gudang,
    nama_gudang: u.nama_gudang,
    kind: u.kind,
    id_lokasi: u.location.length ? Math.min(...u.location.map((l) => l.id_lokasi)) : null,
  }));

  const items = await readAll<ItemRef>((a, b) =>
    supabase.from("item").select("id_barang, nama, id_barang_source").order("id_barang").range(a, b),
  );

  const held = await readAll<{ id_gudang: number; id_barang: number }>((a, b) =>
    supabase
      .from("inventory")
      .select("id_gudang, id_barang")
      .in(
        "id_gudang",
        units.map((u) => u.id_gudang),
      )
      .order("id_inventory")
      .range(a, b),
  );
  const existing = new Set(held.map((h) => `${h.id_gudang}:${h.id_barang}`));
  return { units, items, existing };
}

/** Reads and checks the file; writes nothing. */
export async function checkUnitItemsFile(
  formData: FormData,
): Promise<Result<{ rows: RawItemRow[]; checked: CheckedItemRow[]; summary: ItemSummary }>> {
  const session = await requireMaster();
  if (!session) return { ok: false, error: NOT_MASTER };

  const defaultUnit = /^\d+$/.test(String(formData.get("unit") ?? "")) ? Number(formData.get("unit")) : null;
  const sheet = await readSheet(formData.get("file"), { raw: true });
  if (!sheet.ok) return sheet;
  if (sheet.rows.length < 2)
    return { ok: false, error: "File tidak berisi data (butuh baris judul kolom dan minimal satu baris data)." };

  const [header, ...body] = sheet.rows;
  const column = mapUnitItemHeaders(header.cells);
  if (column.barang < 0 && column.idBarang < 0)
    return { ok: false, error: 'Kolom "Barang" (atau "ID Barang") tidak ditemukan di baris pertama. Gunakan templat dari tombol "Unduh templat".' };
  if (column.unit < 0 && defaultUnit === null)
    return { ok: false, error: 'File tidak punya kolom "Inventori". Tambahkan kolomnya, atau pilih inventori tujuan di atas.' };
  if (body.length > MAX_UNIT_ITEM_ROWS)
    return { ok: false, error: `Terlalu banyak baris (${body.length}); maksimal ${MAX_UNIT_ITEM_ROWS} per impor.` };

  const rows = toRawItemRows(body, column);
  try {
    const ref = await loadReference(session.supabase);
    const { checked, newItems } = planUnitItems(rows, ref.units, ref.items, ref.existing, defaultUnit);
    return { ok: true, rows, checked, summary: summarizeItems(checked, newItems) };
  } catch (e) {
    return { ok: false, error: `Gagal memeriksa data: ${e instanceof Error ? e.message : "kesalahan tidak dikenal"}` };
  }
}

const inputSchema = z.object({
  unit: z.number().int().positive().nullable(),
  rows: z
    .array(
      z.object({
        line: z.number().int().min(0).max(1_000_000),
        unit: z.string().max(300),
        barang: z.string().max(300),
        idBarang: z.string().max(300),
        stok: z.string().max(300),
        satuan: z.string().max(100).default(""),
      }),
    )
    .min(1)
    .max(MAX_UNIT_ITEM_ROWS),
});

/**
 * The producer new catalog items get: "NON PRODUSEN", as in the hospital's
 * stock opname templates (whose ID for it is 815), created if missing.
 */
const NO_PRODUCER = { nama: "NON PRODUSEN", id_produsen_source: 815 };

async function noProducerId(supabase: AppSupabaseClient) {
  const { data, error } = await supabase
    .from("producer")
    .select("id_produsen, nama, id_produsen_source")
    .or(`id_produsen_source.eq.${NO_PRODUCER.id_produsen_source},nama.ilike."${NO_PRODUCER.nama}"`)
    .order("id_produsen")
    .limit(10);
  if (error) throw new Error(error.message);
  const found = data?.find((p) => p.id_produsen_source === NO_PRODUCER.id_produsen_source) ?? data?.[0];
  if (found) return found.id_produsen as number;
  const { data: created, error: insertError } = await supabase.from("producer").insert(NO_PRODUCER).select("id_produsen").single();
  if (insertError) throw new Error(insertError.message);
  return created.id_produsen as number;
}

/**
 * Adds every new item to its unit's inventory, all or nothing, first adding
 * the items the catalog doesn't have yet. The rows are checked again against
 * the database as it is now, so a change since the preview (or a tampered
 * request) can't add anything the check would refuse. New catalog items are
 * saved before the unit items; if that second step fails they stay in the
 * catalog, and uploading the file again picks them up instead of repeating them.
 */
export async function applyUnitItems(input: unknown): Promise<Result<{ added: number; skipped: number; newItems: number }>> {
  const session = await requireMaster();
  if (!session) return { ok: false, error: NOT_MASTER };
  const parsed = inputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Data impor tidak valid." };

  let plan;
  try {
    const ref = await loadReference(session.supabase);
    plan = planUnitItems(parsed.data.rows, ref.units, ref.items, ref.existing, parsed.data.unit);
  } catch (e) {
    return { ok: false, error: `Gagal memeriksa data: ${e instanceof Error ? e.message : "kesalahan tidak dikenal"}` };
  }
  const summary = summarizeItems(plan.checked, plan.newItems);
  if (summary.errors)
    return { ok: false, error: `Masih ada ${summary.errors} baris bermasalah. Data berubah sejak pemeriksaan; unggah ulang file untuk memeriksa lagi.` };
  if (!plan.inserts.length) return { ok: true, added: 0, skipped: summary.exists, newItems: 0 };

  // New catalog items first, in one insert, to learn their id_barang.
  const idByKey = new Map<string, number>();
  if (plan.newItems.length) {
    try {
      const id_produsen = await noProducerId(session.supabase);
      const { data, error } = await session.supabase
        .from("item")
        .insert(plan.newItems.map((n) => ({ nama: n.nama, id_barang_source: n.id_barang_source, satuan_jual: n.satuan_jual, id_produsen })))
        .select("id_barang, nama, id_barang_source");
      if (error) throw new Error(error.message);
      for (const it of data ?? []) idByKey.set(newItemKey(it.id_barang_source, it.nama), it.id_barang);
    } catch (e) {
      return { ok: false, error: `Tidak ada item yang ditambahkan. Gagal menambah barang baru ke katalog: ${e instanceof Error ? e.message : "kesalahan tidak dikenal"}` };
    }
  }

  const rows = plan.inserts.map(({ item, ...rest }) => ({ ...rest, id_barang: typeof item === "number" ? item : idByKey.get(item) }));
  if (rows.some((r) => r.id_barang === undefined))
    return { ok: false, error: "Barang baru sudah masuk katalog, tetapi belum ditambahkan ke unit. Unggah ulang file untuk menyelesaikannya." };

  // One insert, so if the database rejects any row none of them are added.
  const { error } = await session.supabase.from("inventory").insert(rows);
  if (error)
    return {
      ok: false,
      error: `Tidak ada item yang ditambahkan ke unit. ${error.message}${plan.newItems.length ? " Barang baru sudah masuk katalog; unggah ulang file setelah masalahnya diperbaiki." : ""}`,
    };

  revalidatePath("/stok");
  revalidatePath("/stock-opname");
  revalidatePath("/dashboard");
  return { ok: true, added: plan.inserts.length, skipped: summary.exists, newItems: plan.newItems.length };
}
