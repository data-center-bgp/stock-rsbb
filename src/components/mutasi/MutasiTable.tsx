"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { loadLookups, type Lookups } from "@/lib/lookups";
import { saveStockTransaction } from "@/lib/save-transaction";
import { MUTASI_TYPES, UNIT_MUTASI_TYPES } from "@/lib/mutasi";
import { resolveEntry, type EntryMode } from "@/lib/quantity-entry";
import { numberFormat } from "@/components/history/parts";
import { CheckCircleIcon, SpinnerIcon } from "@/components/icons";
import { SearchSelect } from "@/components/SearchSelect";
import { Alert, fieldClass } from "@/components/ui";
import type { StockTransactionType } from "@/lib/types";

export type MutasiRow = {
  id_inventory: number;
  item_nama: string;
  satuan_jual: string;
  nama_lokasi: string | null;
  current_qty: number;
  /** A unit item with no transaction or count yet: its first Pemakaian asks for the starting stock (0021). */
  no_record?: boolean;
};

type RowState = {
  text: string;
  batch: string;
  expiry: string;
  status: "idle" | "saving" | "saved" | "queued";
  error: string | null;
  /** Stock after this row's last save, valid while the server still sends `base` as the stock. */
  override: { base: number; qty: number } | null;
  /** Starting stock typed for an item with no record yet (null: untouched, shows the imported Stok Awal). */
  awal: string | null;
  /** A starting stock has been sent for this row (saved or queued), so it isn't asked again. */
  started: boolean;
};

const EMPTY: RowState = { text: "", batch: "", expiry: "", status: "idle", error: null, override: null, awal: null, started: false };

const parseAwal = (text: string) => (/^\d{1,9}$/.test(text.trim()) ? Number(text.trim()) : null);

// Same carry-over key as the single-item Mutasi form.
const LAST_KEY = "mutasi:last";
type Last = { type: StockTransactionType | null; date: string; distributorId: string; unitId: string };

function readLast(): Last | null {
  try {
    return JSON.parse(sessionStorage.getItem(LAST_KEY) ?? "null");
  } catch {
    return null;
  }
}

const labelClass = "text-xs font-medium text-muted";
const signed = (n: number) => `${n > 0 ? "+" : "−"}${numberFormat.format(Math.abs(n))}`;

/**
 * Many Mutasi (or, in a hospital unit, Pemakaian) at once. Type, date and
 * distributor/unit are chosen once above; each item then gets the quantity, or
 * the stock left, typed into its row, with the change shown as you type.
 * Enter or Simpan saves the row (the same insert as the single-item form) and
 * moves to the next one.
 */
export function MutasiTable({
  rows,
  isUnit,
  today,
  toolbar,
}: {
  rows: MutasiRow[];
  isUnit: boolean;
  today: string;
  toolbar: ReactNode;
}) {
  const types = isUnit ? UNIT_MUTASI_TYPES.filter((t) => t.value === "out_usage") : MUTASI_TYPES;
  // These start the same on the server and in the browser's first render (reading sessionStorage
  // here would make the first browser render differ from the server HTML: React then keeps the
  // server's markup, so the type select showed the remembered type while the Unit/Distributor field
  // was missing). The remembered type, date, distributor and unit are applied right after mount.
  const [type, setType] = useState<StockTransactionType | null>(isUnit ? "out_usage" : null);
  const [date, setDate] = useState(today);
  const [distributorId, setDistributorId] = useState("");
  const [unitId, setUnitId] = useState("");
  const [mode, setMode] = useState<EntryMode>("sisa");
  const [lookups, setLookups] = useState<Lookups | null>(null);
  const [state, setState] = useState<Record<number, RowState>>({});
  const [lastSaved, setLastSaved] = useState<string | null>(null);
  const table = useRef<HTMLTableElement>(null);

  const spec = types.find((t) => t.value === type) ?? null;
  const needsDistributor = spec?.needs === "distributor";

  useEffect(() => {
    if (!isUnit) loadLookups().then(setLookups);
  }, [isUnit]);

  useEffect(() => {
    const last = readLast();
    if (!last) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sessionStorage only exists in the browser, after hydration
    if (!isUnit && types.some((t) => t.value === last.type)) setType(last.type);
    if (last.date && last.date <= today) setDate(last.date);
    setDistributorId(last.distributorId ?? "");
    setUnitId(last.unitId ?? "");
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, on mount
  }, []);

  const get = (id: number) => state[id] ?? EMPTY;
  const patch = (id: number, next: Partial<RowState>) => setState((s) => ({ ...s, [id]: { ...(s[id] ?? EMPTY), ...next } }));
  /** The starting stock as typed, or the one imported for the item while untouched. */
  const awalOf = (r: MutasiRow) => get(r.id_inventory).awal ?? (r.current_qty > 0 ? String(r.current_qty) : "");
  /** Whether this row still asks for a starting stock. */
  const asksStart = (r: MutasiRow) => isUnit && !!r.no_record && !get(r.id_inventory).started;
  /** The stock to compare with: the starting stock being typed, the one just saved here, or the server's. */
  const stockOf = (r: MutasiRow) => {
    if (asksStart(r)) return parseAwal(awalOf(r)) ?? 0;
    const o = get(r.id_inventory).override;
    return o && o.base === r.current_qty ? o.qty : r.current_qty;
  };

  function focusNext(id: number) {
    const inputs = [...(table.current?.querySelectorAll<HTMLInputElement>("input[data-qty]") ?? [])];
    const at = inputs.findIndex((el) => el.dataset.qty === String(id));
    inputs[at + 1]?.focus();
  }

  async function save(r: MutasiRow) {
    const s = get(r.id_inventory);
    const fail = (error: string) => patch(r.id_inventory, { error });
    if (!spec) return fail("Pilih jenis mutasi di atas dulu.");
    if (!date || date > today) return fail(`${spec.dateLabel} tidak boleh setelah hari ini.`);
    if (spec.needs === "distributor" && !distributorId) return fail("Pilih distributor di atas dulu.");
    if (spec.needs === "unit" && !unitId) return fail(`Pilih ${spec.unitLabel?.toLowerCase()} di atas dulu.`);

    const start = asksStart(r);
    if (start && parseAwal(awalOf(r)) === null)
      return fail("Isi stok awal: jumlah barang di unit sebelum pemakaian ini (bilangan bulat 0 atau lebih).");
    const current = stockOf(r);
    const entry = resolveEntry(mode, s.text, current, spec.direction);
    if (entry.problem) return fail(entry.problem);
    const qty = entry.quantity;
    if (!Number.isInteger(qty) || qty <= 0) return fail("Jumlah harus bilangan bulat lebih dari 0.");
    if (spec.direction === "out" && qty > current)
      return fail(
        start
          ? `Jumlah melebihi stok awal (${numberFormat.format(current)} ${r.satuan_jual}).`
          : `Jumlah melebihi stok (${numberFormat.format(current)} ${r.satuan_jual}). Lakukan stock opname jika stok fisik berbeda.`,
      );
    if (needsDistributor) {
      if (!s.batch.trim()) return fail("Isi nomor batch.");
      if (!s.expiry) return fail("Isi tanggal kedaluwarsa.");
    }

    patch(r.id_inventory, { status: "saving", error: null });
    try {
      sessionStorage.setItem(LAST_KEY, JSON.stringify({ type, date, distributorId, unitId } satisfies Last));
    } catch {
      // Private mode: no carry-over.
    }
    const result = await saveStockTransaction({
      id_inventory: r.id_inventory,
      type: spec.value,
      quantity: qty,
      transaction_date: date,
      id_distributor: needsDistributor ? Number(distributorId) : null,
      id_hospital_unit: spec.needs === "unit" ? Number(unitId) : null,
      batch_number: needsDistributor ? s.batch.trim() : null,
      expiry_date: needsDistributor ? s.expiry : null,
      stok_awal: start ? current : null,
    });
    if (result.status === "error") return patch(r.id_inventory, { status: "idle", error: result.message });

    const after = current + (spec.direction === "in" ? qty : -qty);
    patch(r.id_inventory, {
      text: "",
      batch: "",
      expiry: "",
      status: result.status,
      error: null,
      // A queued row isn't in the database yet, so the stock shown stays as it was,
      // except after a starting stock: the server's 0 would mean nothing here.
      override: result.status === "saved" || start ? { base: r.current_qty, qty: after } : s.override,
      started: s.started || start,
    });
    setLastSaved(
      result.status === "saved"
        ? `${r.item_nama}: ${spec.label.toLowerCase()} ${numberFormat.format(qty)} ${r.satuan_jual} tersimpan, stok menjadi ${numberFormat.format(after)}.`
        : `${r.item_nama}: tidak ada koneksi, disimpan di perangkat dan akan tersinkron otomatis.`,
    );
    focusNext(r.id_inventory);
  }

  const noDistributors = lookups !== null && lookups.distributors.length === 0;
  const noUnits = lookups !== null && lookups.units.length === 0;
  const inGroup = types.filter((t) => t.direction === "in");
  const outGroup = types.filter((t) => t.direction === "out");

  return (
    <>
      <div className="flex flex-col gap-4 p-4 lg:p-5">
        <div className="flex flex-wrap items-end gap-4">
          {!isUnit && (
            <div className="flex flex-col gap-1.5">
              <label htmlFor="mt-type" className={labelClass}>
                Jenis mutasi
              </label>
              <select
                id="mt-type"
                value={type ?? ""}
                onChange={(e) => setType((e.target.value || null) as StockTransactionType | null)}
                className={`${fieldClass} h-10 min-w-56 cursor-pointer pl-3 pr-8`}
              >
                <option value="">Pilih jenis...</option>
                <optgroup label="Barang Masuk">
                  {inGroup.map((t) => (
                    <option key={t.value} value={t.value}>
                      + {t.label}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Barang Keluar">
                  {outGroup.map((t) => (
                    <option key={t.value} value={t.value}>
                      − {t.label}
                    </option>
                  ))}
                </optgroup>
              </select>
            </div>
          )}

          <div className="flex flex-col gap-1.5">
            <label htmlFor="mt-date" className={labelClass}>
              {spec?.dateLabel ?? "Tanggal"}
            </label>
            <input
              id="mt-date"
              type="date"
              max={today}
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className={`${fieldClass} h-10 px-3`}
            />
          </div>

          {needsDistributor && (
            <div className="flex w-72 flex-col gap-1.5">
              <label htmlFor="mt-distributor" className={labelClass}>
                Nama Distributor
              </label>
              <SearchSelect
                id="mt-distributor"
                value={distributorId}
                onChange={setDistributorId}
                placeholder={lookups ? "Pilih distributor..." : "Memuat..."}
                options={(lookups?.distributors ?? []).map((d) => ({ value: String(d.id_distributor), label: d.nama }))}
              />
            </div>
          )}
          {spec?.needs === "unit" && (
            <div className="flex w-72 flex-col gap-1.5">
              <label htmlFor="mt-unit" className={labelClass}>
                {spec.unitLabel}
              </label>
              <SearchSelect
                id="mt-unit"
                value={unitId}
                onChange={setUnitId}
                placeholder={lookups ? "Pilih unit..." : "Memuat..."}
                options={(lookups?.units ?? []).map((u) => ({ value: String(u.id_hospital_unit), label: u.nama }))}
              />
            </div>
          )}

          <div className="flex flex-col gap-1.5">
            <span className={labelClass} id="mt-mode">
              Cara mengisi
            </span>
            <div className="grid grid-cols-2 gap-1 rounded-xl bg-surface-muted p-1" role="group" aria-labelledby="mt-mode">
              {(
                [
                  ["sisa", "Isi sisa stok"],
                  ["jumlah", "Isi jumlah"],
                ] as const
              ).map(([value, text]) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={mode === value}
                  onClick={() => {
                    setMode(value);
                    setState((s) => Object.fromEntries(Object.entries(s).map(([id, v]) => [id, { ...v, text: "", error: null }])));
                  }}
                  className={`h-8 whitespace-nowrap rounded-lg px-3 text-sm font-medium transition-colors ${
                    mode === value ? "bg-surface text-foreground shadow-sm" : "text-muted hover:text-foreground"
                  }`}
                >
                  {text}
                </button>
              ))}
            </div>
          </div>

          <div className="ml-auto">{toolbar}</div>
        </div>

        {noDistributors && needsDistributor && (
          <Alert tone="warning">Belum ada data distributor. Minta master menambahkannya di Data Master.</Alert>
        )}
        {noUnits && spec?.needs === "unit" && (
          <Alert tone="warning">Belum ada data unit. Minta master menambahkannya di Data Master.</Alert>
        )}
        <p role="status" aria-live="polite" className="text-sm text-muted">
          {lastSaved ??
            (spec
              ? mode === "sisa"
                ? "Ketik sisa stok setelah mutasi untuk tiap item, lalu tekan Enter. Perubahannya langsung terlihat."
                : "Ketik jumlah mutasi untuk tiap item, lalu tekan Enter."
              : "Pilih jenis mutasi dulu, lalu isi item yang berubah saja.")}
        </p>
      </div>

      <div className="overflow-x-auto border-t border-border">
        <table ref={table} className={`w-full text-left text-sm ${needsDistributor ? "min-w-[1180px]" : "min-w-[860px]"}`}>
          <thead className="bg-surface-muted text-xs text-muted">
            <tr>
              <th className="px-5 py-2.5 font-medium">Item</th>
              <th className="px-3 py-2.5 text-right font-medium">{isUnit ? "Stok unit" : "Stok sistem"}</th>
              <th className="px-3 py-2.5 text-right font-medium">{mode === "sisa" ? "Sisa stok" : "Jumlah"}</th>
              <th className="px-3 py-2.5 text-right font-medium">Perubahan</th>
              {needsDistributor && (
                <>
                  <th className="px-3 py-2.5 font-medium">Nomor batch</th>
                  <th className="px-3 py-2.5 font-medium">Expire date</th>
                </>
              )}
              <th className="px-3 py-2.5 font-medium" />
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const s = get(r.id_inventory);
              const current = stockOf(r);
              const typed = s.text.trim() !== "";
              const entry = spec && typed ? resolveEntry(mode, s.text, current, spec.direction) : null;
              const change = entry?.after == null ? null : entry.after - current;
              const tooMuch = !!spec && typed && mode === "jumlah" && spec.direction === "out" && entry!.quantity > current;
              return (
                <tr key={r.id_inventory} className="border-t border-border align-top">
                  <td className="px-5 py-3">
                    <span className="font-medium">{r.item_nama}</span>
                    {r.nama_lokasi && <span className="block text-xs text-muted">{r.nama_lokasi}</span>}
                  </td>
                  <td className={`px-3 text-right tabular-nums ${asksStart(r) ? "py-2" : "py-3"}`}>
                    {asksStart(r) ? (
                      <>
                        <input
                          type="number"
                          inputMode="numeric"
                          min={0}
                          step={1}
                          aria-label={`Stok awal ${r.item_nama}`}
                          placeholder="Stok awal"
                          value={awalOf(r)}
                          disabled={s.status === "saving"}
                          onChange={(e) => patch(r.id_inventory, { awal: e.target.value, error: null, status: "idle" })}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              void save(r);
                            }
                          }}
                          className={`${fieldClass} h-10 w-28 border-amber-500/60 px-3 text-right font-semibold tabular-nums`}
                        />
                        <span className="mt-1 block text-xs text-amber-700 dark:text-amber-400">Isi stok awal</span>
                      </>
                    ) : (
                      <>
                        {numberFormat.format(current)}
                        <span className="ml-1 text-xs text-muted">{r.satuan_jual}</span>
                      </>
                    )}
                  </td>
                  <td className="px-3 py-2 text-right">
                    <input
                      type="number"
                      inputMode="numeric"
                      min={0}
                      step={1}
                      data-qty={r.id_inventory}
                      aria-label={`${mode === "sisa" ? "Sisa stok" : "Jumlah"} ${r.item_nama}`}
                      value={s.text}
                      disabled={s.status === "saving"}
                      onChange={(e) => patch(r.id_inventory, { text: e.target.value, error: null, status: "idle" })}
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
                    {change !== null && !tooMuch ? (
                      <>
                        <span
                          className={`font-semibold ${change > 0 ? "text-emerald-700 dark:text-emerald-400" : "text-rose-700 dark:text-rose-400"}`}
                        >
                          {signed(change)}
                        </span>
                        <span className="block text-xs text-muted">
                          stok jadi {numberFormat.format(entry!.after!)}
                        </span>
                      </>
                    ) : tooMuch ? (
                      <span className="text-xs text-rose-700 dark:text-rose-400">Melebihi stok</span>
                    ) : entry?.problem ? (
                      <span className="block max-w-56 text-right text-xs text-rose-700 dark:text-rose-400">{entry.problem}</span>
                    ) : (
                      <span className="text-muted">—</span>
                    )}
                  </td>
                  {needsDistributor && (
                    <>
                      <td className="px-3 py-2">
                        <input
                          value={s.batch}
                          autoCapitalize="characters"
                          aria-label={`Nomor batch ${r.item_nama}`}
                          onChange={(e) => patch(r.id_inventory, { batch: e.target.value, error: null })}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              void save(r);
                            }
                          }}
                          className={`${fieldClass} h-10 w-36 px-3`}
                        />
                      </td>
                      <td className="px-3 py-2">
                        <input
                          type="date"
                          value={s.expiry}
                          aria-label={`Expire date ${r.item_nama}`}
                          onChange={(e) => patch(r.id_inventory, { expiry: e.target.value, error: null })}
                          className={`${fieldClass} h-10 px-3`}
                        />
                      </td>
                    </>
                  )}
                  <td className="whitespace-nowrap px-3 py-2 text-right">
                    <button
                      type="button"
                      onClick={() => void save(r)}
                      disabled={s.status === "saving" || !typed}
                      className="inline-flex h-10 items-center gap-2 rounded-xl border border-border bg-surface px-4 text-sm font-medium transition-colors hover:bg-surface-muted disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {s.status === "saving" && <SpinnerIcon className="size-4" />}
                      Simpan
                    </button>
                    {(s.status === "saved" || s.status === "queued") && (
                      <span
                        className={`mt-1 flex items-center justify-end gap-1 text-xs font-medium ${
                          s.status === "saved" ? "text-emerald-700 dark:text-emerald-400" : "text-amber-700 dark:text-amber-400"
                        }`}
                      >
                        <CheckCircleIcon className="size-3.5" /> {s.status === "saved" ? "Tersimpan" : "Antre (offline)"}
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}
