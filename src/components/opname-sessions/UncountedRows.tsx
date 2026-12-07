"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { numberFormat } from "@/components/history/parts";
import { CheckCircleIcon, SpinnerIcon } from "@/components/icons";
import { Alert, fieldClass } from "@/components/ui";
import type { UncountedRow } from "@/lib/opname-sessions";

type RowState = { text: string; status: "idle" | "saving" | "saved"; error: string | null; selisih: number | null };

export type CountableRow = UncountedRow & {
  /** A unit item with nothing recorded yet: its first count becomes the starting stock, so there is no selisih. */
  first: boolean;
};

const EMPTY: RowState = { text: "", status: "idle", error: null, selisih: null };

/**
 * The "Belum dihitung" list of a session in progress, where the physical count
 * is typed straight into the row. The difference with the system stock shows as
 * you type; Enter or Simpan records the count (the same insert the scan screen
 * makes) and moves on to the next item.
 */
export function UncountedRows({
  sessionId,
  rows,
  isUnit,
  canCount,
}: {
  sessionId: string;
  rows: CountableRow[];
  isUnit: boolean;
  canCount: boolean;
}) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [state, setState] = useState<Record<number, RowState>>({});
  const [last, setLast] = useState<string | null>(null);
  const table = useRef<HTMLTableElement>(null);

  const get = (id: number) => state[id] ?? EMPTY;
  const patch = (id: number, next: Partial<RowState>) => setState((s) => ({ ...s, [id]: { ...(s[id] ?? EMPTY), ...next } }));

  function focusNext(id: number) {
    const inputs = [...(table.current?.querySelectorAll<HTMLInputElement>("input[data-count]:not(:disabled)") ?? [])];
    const at = inputs.findIndex((el) => el.dataset.count === String(id));
    inputs[at + 1]?.focus();
  }

  async function save(row: CountableRow) {
    const { text } = get(row.id_inventory);
    if (text.trim() === "") return patch(row.id_inventory, { error: "Isi hasil hitung dulu." });
    const counted = Number(text);
    if (!Number.isInteger(counted) || counted < 0)
      return patch(row.id_inventory, { error: "Jumlah harus bilangan bulat 0 atau lebih." });
    if (!navigator.onLine)
      return patch(row.id_inventory, { error: "Tidak ada koneksi. Stock opname perlu disimpan saat online." });

    patch(row.id_inventory, { status: "saving", error: null });
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("Sesi login sudah habis, silakan masuk kembali.");
      const { error } = await supabase.from("opname_count").insert({
        id_opname_count: crypto.randomUUID(),
        id_opname_session: sessionId,
        id_inventory: row.id_inventory,
        // Units: the database compares with the unit's own stock (see OpnameForm).
        system_qty_snapshot: row.current_qty,
        counted_qty: counted,
      });
      if (error) throw error;

      const selisih = row.first ? 0 : counted - row.current_qty;
      patch(row.id_inventory, { status: "saved", selisih });
      setLast(
        `${row.item_nama}: ${numberFormat.format(counted)} ${row.satuan_jual} tersimpan${
          row.first ? " (jadi stok awal)" : selisih === 0 ? " (sesuai)" : ` (selisih ${selisih > 0 ? "+" : "−"}${numberFormat.format(Math.abs(selisih))})`
        }.`,
      );
      focusNext(row.id_inventory);
      // Updates the totals and tabs; the counted item leaves this list.
      startTransition(() => router.refresh());
    } catch (err) {
      const message = err instanceof Error ? err.message : (err as { message?: string })?.message;
      patch(row.id_inventory, { status: "idle", error: message || "Gagal menyimpan." });
    }
  }

  return (
    <>
      {canCount && (
        <p role="status" aria-live="polite" className="px-5 py-2.5 text-sm text-muted">
          {last ?? "Ketik hasil hitung fisik tiap item, lalu tekan Enter. Selisihnya langsung terlihat."}
        </p>
      )}
      <table ref={table} className={`w-full text-left text-sm ${canCount ? "min-w-[900px]" : "min-w-[560px]"}`}>
        <thead className="bg-surface-muted text-xs text-muted">
          <tr>
            <th className="px-5 py-2.5 font-medium">Item</th>
            <th className="px-3 py-2.5 font-medium">Lokasi</th>
            <th className="px-3 py-2.5 text-right font-medium">{isUnit ? "Stok unit" : "Stok sistem"}</th>
            {canCount && (
              <>
                <th className="px-3 py-2.5 text-right font-medium">Hasil hitung</th>
                <th className="px-3 py-2.5 text-right font-medium">Selisih</th>
                <th className="px-3 py-2.5 font-medium" />
              </>
            )}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const s = get(r.id_inventory);
            const typed = s.text.trim() === "" ? null : Number(s.text);
            const valid = typed !== null && Number.isInteger(typed) && typed >= 0;
            const diff = r.first || !valid ? null : typed - r.current_qty;
            const saved = s.status === "saved";
            return (
              <tr key={r.id_inventory} className="border-t border-border align-top">
                <td className="px-5 py-3 font-medium">{r.item_nama}</td>
                <td className="px-3 py-3 text-muted">{r.nama_lokasi ?? "—"}</td>
                <td className="px-3 py-3 text-right tabular-nums">
                  {numberFormat.format(r.current_qty)}
                  <span className="ml-1 text-xs text-muted">{r.satuan_jual}</span>
                </td>
                {canCount && (
                  <>
                    <td className="px-3 py-2 text-right">
                      <input
                        type="number"
                        inputMode="numeric"
                        min={0}
                        step={1}
                        data-count={r.id_inventory}
                        aria-label={`Hasil hitung ${r.item_nama}`}
                        value={s.text}
                        disabled={s.status !== "idle"}
                        onChange={(e) => patch(r.id_inventory, { text: e.target.value, error: null })}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            void save(r);
                          }
                        }}
                        className={`${fieldClass} h-10 w-28 px-3 text-right font-semibold tabular-nums`}
                      />
                      {s.error && (
                        <span role="alert" className="mt-1 block max-w-56 text-xs text-rose-700 dark:text-rose-400">
                          {s.error}
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums">
                      {saved ? (
                        <span className="text-muted">{r.first ? "Stok awal" : s.selisih === 0 ? "Sesuai" : fmt(s.selisih ?? 0)}</span>
                      ) : r.first ? (
                        <span className="text-xs text-muted">{valid ? "Jadi stok awal" : "—"}</span>
                      ) : diff === null ? (
                        <span className="text-muted">—</span>
                      ) : diff === 0 ? (
                        <span className="font-medium text-emerald-700 dark:text-emerald-400">Sesuai</span>
                      ) : (
                        <span className={`font-semibold ${diff > 0 ? "text-emerald-700 dark:text-emerald-400" : "text-rose-700 dark:text-rose-400"}`}>
                          {fmt(diff)}
                        </span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2 text-right">
                      {saved ? (
                        <span className="inline-flex items-center gap-1 text-sm font-medium text-emerald-700 dark:text-emerald-400">
                          <CheckCircleIcon className="size-4" /> Tersimpan
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void save(r)}
                          disabled={s.status === "saving" || !valid}
                          className="inline-flex h-10 items-center gap-2 rounded-xl border border-border bg-surface px-4 text-sm font-medium transition-colors hover:bg-surface-muted disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {s.status === "saving" && <SpinnerIcon className="size-4" />}
                          Simpan
                        </button>
                      )}
                    </td>
                  </>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
      {canCount && rows.some((r) => r.first) && (
        <div className="border-t border-border p-4">
          <Alert tone="warning">
            Item yang belum punya catatan di unit ini: hitungan pertamanya menjadi stok awal, jadi tidak ada selisih.
          </Alert>
        </div>
      )}
    </>
  );
}

function fmt(n: number) {
  return `${n > 0 ? "+" : "−"}${numberFormat.format(Math.abs(n))}`;
}
