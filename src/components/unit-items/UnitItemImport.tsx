"use client";

import { useState } from "react";
import { applyUnitItems, checkUnitItemsFile } from "@/app/(app)/impor-item/actions";
import { MAX_UPLOAD_BYTES } from "@/lib/lookup-import";
import type { CheckedItemRow, ItemRowStatus, ItemSummary, RawItemRow } from "@/lib/unit-items";
import { SpinnerIcon, UploadIcon } from "@/components/icons";
import { Alert, cardClass, fieldClass, primaryButtonClass, secondaryButtonClass } from "@/components/ui";

type Checked = { fileName: string; unit: number | null; rows: RawItemRow[]; checked: CheckedItemRow[]; summary: ItemSummary };

const STATUS: Record<ItemRowStatus, { label: string; className: string }> = {
  add: { label: "Ditambah", className: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-400" },
  exists: { label: "Sudah ada", className: "bg-surface-muted text-muted" },
  error: { label: "Salah", className: "bg-rose-500/12 text-rose-700 dark:text-rose-400" },
};

// Rows drawn at once; the whole file is still checked and imported.
const SHOWN_ROWS = 300;
const numberFormat = new Intl.NumberFormat("id-ID");

// Upload the item list of one or more hospital units, see what each row would
// do (and which ones can't be imported), then add them all in one go.
export function UnitItemImport({ units, held }: { units: { id_gudang: number; nama_gudang: string }[]; held: number }) {
  const [unit, setUnit] = useState("");
  const [data, setData] = useState<Checked | null>(null);
  const [busy, setBusy] = useState<"check" | "import" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [onlyProblems, setOnlyProblems] = useState(false);
  const [done, setDone] = useState<{ added: number; skipped: number; newItems: number; fileName: string } | null>(null);
  const [total, setTotal] = useState(held);

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ""; // so picking the same file again still fires
    if (!file) return;
    setError(null);
    setDone(null);
    if (file.size > MAX_UPLOAD_BYTES) return setError("File terlalu besar (maksimal 3 MB).");

    setBusy("check");
    const formData = new FormData();
    formData.append("file", file);
    formData.append("unit", unit);
    const result = await checkUnitItemsFile(formData).catch(() => null);
    setBusy(null);
    if (!result) return setError("Tidak dapat terhubung ke server. Periksa koneksi Anda.");
    if (!result.ok) {
      setData(null);
      return setError(result.error);
    }
    setData({ fileName: file.name, unit: unit ? Number(unit) : null, rows: result.rows, checked: result.checked, summary: result.summary });
    setOnlyProblems(result.summary.errors > 0);
  }

  async function runImport() {
    if (!data) return;
    setBusy("import");
    setError(null);
    const result = await applyUnitItems({ unit: data.unit, rows: data.rows }).catch(() => null);
    setBusy(null);
    if (!result) return setError("Tidak dapat terhubung ke server. Periksa koneksi Anda.");
    if (!result.ok) return setError(result.error);
    setDone({ added: result.added, skipped: result.skipped, newItems: result.newItems, fileName: data.fileName });
    setTotal((t) => t + result.added);
    setData(null);
  }

  const summary = data?.summary;
  const canImport = !!summary && !summary.errors && summary.add > 0;
  const visible = data ? data.checked.filter((r) => !onlyProblems || r.status === "error") : [];

  return (
    <div className="flex flex-col gap-4">
      {total === 0 && !done && (
        <Alert tone="warning">
          Belum ada item di inventori unit mana pun. Unggah daftar item awal di bawah, supaya unit bisa mulai mencatat
          pemakaian dan stock opname.
        </Alert>
      )}
      {error && <Alert tone="danger">{error}</Alert>}
      {done && (
        <Alert tone="success">
          {numberFormat.format(done.added)} item dari {done.fileName} ditambahkan ke inventori unit
          {done.newItems > 0 ? ` (${numberFormat.format(done.newItems)} di antaranya barang baru, kini ada di katalog)` : ""}
          {done.skipped > 0 ? `; ${numberFormat.format(done.skipped)} sudah ada dan dilewati` : ""}. Label QR bisa dicetak dari
          menu Label QR.
        </Alert>
      )}

      <div className={`${cardClass} flex flex-wrap items-center gap-3 p-4`}>
        <label htmlFor="unit" className="text-sm font-medium">
          Inventori tujuan
        </label>
        <select
          id="unit"
          value={unit}
          onChange={(e) => setUnit(e.target.value)}
          className={`${fieldClass} h-10 cursor-pointer pl-3 pr-8`}
          disabled={busy !== null}
        >
          <option value="">Sesuai kolom Inventori di file</option>
          {units.map((u) => (
            <option key={u.id_gudang} value={u.id_gudang}>
              {u.nama_gudang}
            </option>
          ))}
        </select>
        <p className="basis-full text-xs text-muted">
          Pilih satu inventori jika file hanya berisi item satu unit. Tanpa pilihan, setiap baris memakai kolom Inventori
          miliknya, sehingga beberapa unit bisa diimpor sekaligus. Pilih sebelum mengunggah file.
        </p>
      </div>

      <label
        className={`flex cursor-pointer items-center justify-center gap-2 rounded-2xl border border-dashed border-border bg-surface px-4 py-8 text-sm text-muted transition-colors hover:border-primary hover:text-foreground ${busy ? "pointer-events-none opacity-60" : ""}`}
      >
        {busy === "check" ? <SpinnerIcon className="size-4" /> : <UploadIcon className="size-4" />}
        {busy === "check"
          ? "Memeriksa file..."
          : data
            ? `${data.fileName} · ${data.checked.length} baris — pilih file lain`
            : "Pilih file .xlsx atau .csv"}
        <input type="file" accept=".xlsx,.csv" onChange={onFile} className="sr-only" />
      </label>

      {data && summary && (
        <section className={`${cardClass} flex flex-col`}>
          <div className="flex flex-wrap items-center gap-2 border-b border-border p-4 text-xs">
            <span className="rounded-full bg-surface-muted px-2.5 py-1 font-medium">{summary.total} baris</span>
            {summary.add > 0 && (
              <span className={`rounded-full px-2.5 py-1 font-medium ${STATUS.add.className}`}>
                {summary.add} ditambah ke {summary.units} inventori
              </span>
            )}
            {summary.newItems > 0 && (
              <span className={`rounded-full px-2.5 py-1 font-medium ${STATUS.add.className}`}>
                {summary.newItems} barang baru ke katalog
              </span>
            )}
            {summary.exists > 0 && (
              <span className={`rounded-full px-2.5 py-1 font-medium ${STATUS.exists.className}`}>{summary.exists} sudah ada</span>
            )}
            {summary.errors > 0 && (
              <span className={`rounded-full px-2.5 py-1 font-medium ${STATUS.error.className}`}>{summary.errors} salah</span>
            )}
            {summary.errors > 0 && (
              <label className="ml-auto flex cursor-pointer items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={onlyProblems}
                  onChange={(e) => setOnlyProblems(e.target.checked)}
                  className="size-4 accent-[var(--primary)]"
                />
                Hanya yang salah
              </label>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="bg-surface-muted text-xs text-muted">
                <tr>
                  <th className="px-3 py-2 font-medium">Baris</th>
                  <th className="px-3 py-2 font-medium">Inventori</th>
                  <th className="px-3 py-2 font-medium">Barang</th>
                  <th className="px-3 py-2 text-right font-medium">Stok awal</th>
                  <th className="px-3 py-2 font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {visible.slice(0, SHOWN_ROWS).map((r) => (
                  <tr key={r.line} className="border-t border-border align-top">
                    <td className="px-3 py-2 tabular-nums text-muted">{r.line}</td>
                    <td className="px-3 py-2">{r.unitName || <span className="text-muted">—</span>}</td>
                    <td className="px-3 py-2">{r.itemName || <span className="text-muted">—</span>}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{r.status === "error" ? <span className="text-muted">—</span> : numberFormat.format(r.stok)}</td>
                    <td className="px-3 py-2">
                      <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${STATUS[r.status].className}`}>
                        {STATUS[r.status].label}
                      </span>
                      {r.message && <span className="mt-1 block max-w-md text-xs text-muted">{r.message}</span>}
                    </td>
                  </tr>
                ))}
                {!visible.length && (
                  <tr>
                    <td colSpan={5} className="px-3 py-8 text-center text-muted">
                      Tidak ada baris untuk ditampilkan.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          {visible.length > SHOWN_ROWS && (
            <p className="border-t border-border px-4 py-2.5 text-xs text-muted">
              Menampilkan {SHOWN_ROWS} dari {visible.length} baris. Semua baris tetap diperiksa dan diimpor.
            </p>
          )}

          <div className="flex flex-col gap-3 border-t border-border p-4">
            {summary.errors > 0 && (
              <Alert tone="danger">
                Impor ditahan sampai semua baris benar. Perbaiki {summary.errors} baris yang salah di file, lalu unggah
                ulang. Tidak ada item yang ditambahkan sebagian.
              </Alert>
            )}
            {summary.errors === 0 && summary.add === 0 && (
              <Alert tone="warning">Semua item di file ini sudah ada di inventori unit. Tidak ada yang perlu diimpor.</Alert>
            )}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setData(null)}
                disabled={busy !== null}
                className={`${secondaryButtonClass} h-11 px-4 text-sm`}
              >
                Batal
              </button>
              <button type="button" onClick={runImport} disabled={!canImport || busy !== null} className={primaryButtonClass}>
                {busy === "import" && <SpinnerIcon className="size-4" />}
                Tambahkan {summary.add} item
              </button>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
