"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getSession } from "@/lib/session";

type Result = { ok: true } | { ok: false; error: string };

const MAX_DELTA = 1_000_000;

const submitSchema = z.object({
  id_inventory: z.number().int().positive(),
  delta: z.number().int().min(-MAX_DELTA).max(MAX_DELTA).refine((n) => n !== 0, "Jumlah tidak boleh 0."),
  reason: z.string().trim().min(1, "Alasan wajib diisi.").max(500, "Alasan terlalu panjang (maksimal 500 karakter)."),
  id_opname_session: z.uuid().nullable(),
});

function refresh(id?: string) {
  revalidatePath("/penyesuaian");
  if (id) revalidatePath(`/penyesuaian/${id}`);
  // An approval moves stock and adds to the item's history.
  revalidatePath("/stok");
  revalidatePath("/riwayat");
  revalidatePath("/dashboard");
}

/**
 * Submits an adjustment for finance's (or a master's) approval. Stock doesn't move yet.
 * Row-level security limits this to a master and the inventory's own staff.
 */
export async function submitAdjustment(args: unknown): Promise<({ ok: true } & { id: string }) | { ok: false; error: string }> {
  const { supabase, user, profile } = await getSession();
  if (!user || (profile?.role !== "master" && profile?.role !== "staff"))
    return { ok: false, error: "Hanya master dan staf inventori yang dapat mengajukan penyesuaian." };
  const parsed = submitSchema.safeParse(args);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Data tidak valid." };
  const input = parsed.data;

  // The Stock Opname session is only a reference: keep it if it belongs to the
  // same inventory as the item, drop it otherwise.
  let session: string | null = null;
  if (input.id_opname_session) {
    const { data: inv } = await supabase.from("inventory").select("id_gudang").eq("id_inventory", input.id_inventory).maybeSingle();
    if (inv) {
      const { data } = await supabase
        .from("opname_session")
        .select("id_opname_session")
        .eq("id_opname_session", input.id_opname_session)
        .eq("id_gudang", inv.id_gudang)
        .maybeSingle();
      session = data ? input.id_opname_session : null;
    }
  }

  const { data, error } = await supabase
    .from("stock_adjustment")
    .insert({ id_inventory: input.id_inventory, delta: input.delta, reason: input.reason, id_opname_session: session })
    .select("id_adjustment")
    .single();
  if (error) {
    // Row-level security: not this person's inventory.
    if (error.code === "42501") return { ok: false, error: "Anda tidak punya akses ke inventori ini." };
    return { ok: false, error: error.message };
  }

  refresh();
  return { ok: true, id: data.id_adjustment as string };
}

const decideSchema = z.object({
  id: z.uuid(),
  approve: z.boolean(),
  note: z.string().trim().max(500).nullable(),
});

/** Finance or a master approves (stock moves, and the item's history records it) or rejects (with a reason). */
export async function decideAdjustment(args: unknown): Promise<Result> {
  const { supabase, profile } = await getSession();
  if (profile?.role !== "finance" && profile?.role !== "master")
    return { ok: false, error: "Hanya keuangan atau master yang dapat menyetujui atau menolak penyesuaian." };
  const parsed = decideSchema.safeParse(args);
  if (!parsed.success) return { ok: false, error: "Permintaan tidak valid." };
  const { id, approve, note } = parsed.data;
  if (!approve && !note) return { ok: false, error: "Alasan penolakan wajib diisi." };

  const { error } = await supabase.rpc("decide_stock_adjustment", { p_id: id, p_approve: approve, p_note: note });
  if (error) return { ok: false, error: error.message };
  refresh(id);
  return { ok: true };
}

/** The submitter (or a master) withdraws a request that is still waiting. */
export async function cancelAdjustment(args: unknown): Promise<Result> {
  const { supabase, profile } = await getSession();
  if (profile?.role !== "master" && profile?.role !== "staff") return { ok: false, error: "Tidak diizinkan." };
  const parsed = z.object({ id: z.uuid() }).safeParse(args);
  if (!parsed.success) return { ok: false, error: "Permintaan tidak valid." };

  const { error } = await supabase.rpc("cancel_stock_adjustment", { p_id: parsed.data.id });
  if (error) return { ok: false, error: error.message };
  refresh(parsed.data.id);
  return { ok: true };
}
