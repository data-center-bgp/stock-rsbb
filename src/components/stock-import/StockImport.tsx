"use client";

import { useState } from "react";
import { applyStockImport, checkStockFile } from "@/app/(app)/impor-stok/actions";
import { MAX_UPLOAD_BYTES } from "@/lib/lookup-import";
import { formatDate } from "@/lib/dates";
import type { CheckSummary, CheckedRow, RawRow, RowStatus } from "@/lib/stock-import";
import { ArrowRightIcon, SpinnerIcon, UploadIcon } from "@/components/icons";
import { Alert, cardClass, primaryButtonClass, secondaryButtonClass } from "@/components/ui";

type Checked = { fileName: string; rows: RawRow[]; checked: CheckedRow[]; summary: CheckSummary };

const STATUS: Record<RowStatus, { label: string; className: string }> = {
  ok: { label: "Siap", className: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-400" },
  warning: { label: "Periksa", className: "bg-amber-500/15 text-amber-700 dark:text-amber-400" },
  error: { label: "Salah", className: "bg-rose-500/12 text-rose-700 dark:text-rose-400" },
};

// Rows drawn at once; the whole file is still checked and imported.
const SHOWN_ROWS = 300;

// Upload a spreadsheet of Mutasi / Pemakaian rows, see what each row would
// do (and which ones can't be imported), then record them all in one go.
export function StockImport() {
  const [data, setData] = useState<Checked | null>(null);
  const [busy, setBusy] = useState<"check" | "import" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [acknowledged, setAcknowledged] = useState(false);
  const [onlyProblems, setOnlyProblems] = useState(false);
  const [imported, setImported] = useState<{ count: number; fileName: string } | null>(null);

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ""; // so picking the same file again still fires
    if (!file) return;
    setError(null);
    setImported(null);
    if (file.size > MAX_UPLOAD_BYTES) return setError("File terlalu besar (maksimal 3 MB).");

    setBusy("check");
    const formData = new FormData();
    formData.append("file", file);
    const result = await checkStockFile(formData).catch(() => null);
    setBusy(null);
    if (!result) return setError("Tidak dapat terhubung ke server. Periksa koneksi Anda.");
    if (!result.ok) {
      setData(null);
      return setError(result.error);
    }
    setData({ fileName: file.name, rows: result.rows, checked: result.checked, summary: result.summary });
    setAcknowledged(false);
    setOnlyProblems(result.summary.errors > 0);
  }

  async function runImport() {
    if (!data) return;
    setBusy("import");
    setError(null);
    const result = await applyStockImport({ fileName: data.fileName, rows: data.rows, acknowledged }).catch(() => null);
    setBusy(null);
    if (!result) return setError("Tidak dapat terhubung ke server. Periksa koneksi Anda.");
    if (!result.ok) return setError(result.error);
    setImported({ count: result.count, fileName: data.fileName });
    setData(null);
  }

  const summary = data?.summary;
  const canImport = !!summary && !summary.errors && summary.total > 0 && (!summary.warnings || acknowledged);
  const visible = data ? data.checked.filter((r) => !onlyProblems || r.status !== "ok") : [];

  return (
    <div className="flex flex-col gap-4">
      {error && <Alert tone="danger">{error}</Alert>}
      {imported && (
        <Alert tone="success">
          {imported.count} transaksi dari {imported.fileName} sudah dicatat. Stok diperbarui dan tampil di Riwayat.
        </Alert>
      )}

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
            {summary.ok > 0 && (
              <span className={`rounded-full px-2.5 py-1 font-medium ${STATUS.ok.className}`}>{summary.ok} siap</span>
            )}
            {summary.warnings > 0 && (
              <span className={`rounded-full px-2.5 py-1 font-medium ${STATUS.warning.className}`}>
                {summary.warnings} perlu diperiksa
              </span>
            )}
            {summary.errors > 0 && (
              <span className={`rounded-full px-2.5 py-1 font-medium ${STATUS.error.className}`}>
                {summary.errors} salah
              </span>
            )}
            <span className="text-muted">
              {summary.inCount} masuk · {summary.outCount} keluar
            </span>
            {summary.warnings + summary.errors > 0 && (
              <label className="ml-auto flex cursor-pointer items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={onlyProblems}
                  onChange={(e) => setOnlyProblems(e.target.checked)}
                  className="size-4 accent-[var(--primary)]"
                />
                Hanya yang bermasalah
              </label>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[960px] text-left text-sm">
              <thead className="bg-surface-muted text-xs text-muted">
                <tr>
                  <th className="px-3 py-2 font-medium">Baris</th>
                  <th className="px-3 py-2 font-medium">Inventori</th>
                  <th className="px-3 py-2 font-medium">Barang</th>
                  <th className="px-3 py-2 font-medium">Jenis</th>
                  <th className="px-3 py-2 text-right font-medium">Jumlah</th>
                  <th className="px-3 py-2 font-medium">Tanggal</th>
                  <th className="px-3 py-2 font-medium">Stok</th>
                  <th className="px-3 py-2 font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {visible.slice(0, SHOWN_ROWS).map((r) => (
                  <tr key={r.line} className="border-t border-border align-top">
                    <td className="px-3 py-2 tabular-nums text-muted">{r.line}</td>
                    <td className="px-3 py-2">{r.inventori || <span className="text-muted">—</span>}</td>
                    <td className="px-3 py-2">
                      {r.barang || <span className="text-muted">—</span>}
                      {r.lokasi && <span className="block text-xs text-muted">{r.lokasi}</span>}
                    </td>
                    <td className="px-3 py-2">
                      {r.jenis || <span className="text-muted">—</span>}
                      {r.detail && <span className="block text-xs text-muted">{r.detail}</span>}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">
                      {r.jumlah !== null ? (
                        <>
                          <span className={r.direction === "in" ? "text-emerald-700 dark:text-emerald-400" : ""}>
                            {r.direction === "in" ? "+" : r.direction === "out" ? "−" : ""}
                            {r.jumlah}
                          </span>
                          {r.satuan && <span className="ml-1 text-xs text-muted">{r.satuan}</span>}
                        </>
                      ) : (
                        <span className="text-muted">—</span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2">
                      {/^\d{4}-\d{2}-\d{2}$/.test(r.tanggal) ? formatDate(r.tanggal) : r.tanggal || <span className="text-muted">hari ini</span>}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2 tabular-nums">
                      {r.before !== null && r.after !== null && r.status !== "error" ? (
                        <span className="inline-flex items-center gap-1.5">
                          {r.before}
                          <ArrowRightIcon className="size-3 text-muted" />
                          {r.after}
                        </span>
                      ) : (
                        <span className="text-muted">{r.before !== null ? r.before : "—"}</span>
                      )}
                    </td>
                    <td className="px-3 py-2">
                      <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${STATUS[r.status].className}`}>
                        {STATUS[r.status].label}
                      </span>
                      {r.message && <span className="mt-1 block max-w-xs text-xs text-muted">{r.message}</span>}
                    </td>
                  </tr>
                ))}
                {!visible.length && (
                  <tr>
                    <td colSpan={8} className="px-3 py-8 text-center text-muted">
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
            {summary.errors > 0 ? (
              <Alert tone="danger">
                Impor ditahan sampai semua baris benar. Perbaiki {summary.errors} baris yang salah di file, lalu unggah
                ulang. Tidak ada baris yang disimpan sebagian.
              </Alert>
            ) : summary.warnings > 0 ? (
              <label className="flex cursor-pointer items-start gap-2.5 text-sm">
                <input
                  type="checkbox"
                  checked={acknowledged}
                  onChange={(e) => setAcknowledged(e.target.checked)}
                  className="mt-0.5 size-4 accent-[var(--primary)]"
                />
                <span>
                  {summary.warnings} baris sama persis dengan transaksi yang sudah ada. Saya sudah memeriksanya dan
                  tetap ingin mengimpor.
                </span>
              </label>
            ) : null}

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
                Impor {summary.total - summary.errors} transaksi
              </button>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
