"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { submitAdjustment } from "@/app/(app)/penyesuaian/actions";
import { createClient } from "@/lib/supabase/client";
import { ScanLineIcon, SearchIcon, SpinnerIcon } from "@/components/icons";
import { scanHref } from "@/lib/input-mode";
import { Alert, fieldClass, primaryButtonClass, secondaryButtonClass } from "@/components/ui";

type Unit = { id_gudang: number; nama_gudang: string; kind: string };

export type PickedItem = {
  id_inventory: number;
  id_gudang: number;
  nama: string;
  satuan_jual: string;
  lokasi: string | null;
  current_qty: number;
};

type Props = {
  units: Unit[];
  /** Staff are fixed to their inventory; masters choose. */
  lockedGudang: number | null;
  /** From a link (an item, or a Stock Opname count): item, session and suggested change. */
  initialItem: PickedItem | null;
  initialDelta: number | null;
  sessionId: string | null;
};

const numberFormat = new Intl.NumberFormat("id-ID");
const likePattern = (q: string) => `%${q.replace(/[\\%_]/g, "\\$&")}%`;
const selectClass = `${fieldClass} h-11 w-full cursor-pointer px-3`;

// Submit an adjustment: pick the item, say whether stock goes up or down, by
// how much and why. The stock changes only once finance approves it.
export function AdjustmentForm({ units, lockedGudang, initialItem, initialDelta, sessionId }: Props) {
  const router = useRouter();
  const [gudang, setGudang] = useState<number | "">(initialItem?.id_gudang ?? lockedGudang ?? (units.length === 1 ? units[0].id_gudang : ""));
  const [item, setItem] = useState<PickedItem | null>(initialItem);
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<PickedItem[]>([]);
  const [searching, setSearching] = useState(false);
  const [direction, setDirection] = useState<"tambah" | "kurangi">(initialDelta !== null && initialDelta < 0 ? "kurangi" : "tambah");
  const [qty, setQty] = useState(initialDelta ? String(Math.abs(initialDelta)) : "");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const requestId = useRef(0);

  useEffect(() => {
    const q = query.trim();
    if (gudang === "" || q.length < 2) return;
    const id = ++requestId.current;
    const timer = setTimeout(async () => {
      setSearching(true);
      const { data, error } = await createClient()
        .from("inventory")
        .select("id_inventory, id_gudang, current_qty, item:id_barang!inner(nama, satuan_jual), location:id_lokasi(nama_lokasi)")
        .eq("id_gudang", gudang)
        .ilike("item.nama", likePattern(q))
        .limit(15);
      if (id !== requestId.current) return; // a newer search is on its way
      setSearching(false);
      if (error) return setError(error.message);
      type Row = {
        id_inventory: number;
        id_gudang: number;
        current_qty: number;
        item: { nama: string; satuan_jual: string };
        location: { nama_lokasi: string } | null;
      };
      setHits(
        (data as unknown as Row[])
          .map((r) => ({
            id_inventory: r.id_inventory,
            id_gudang: r.id_gudang,
            nama: r.item.nama,
            satuan_jual: r.item.satuan_jual,
            lokasi: r.location?.nama_lokasi ?? null,
            current_qty: r.current_qty,
          }))
          .sort((a, b) => a.nama.localeCompare(b.nama)),
      );
    }, 250);
    return () => clearTimeout(timer);
  }, [query, gudang]);

  const amount = /^\d{1,7}$/.test(qty.trim()) ? Number(qty) : null;
  const delta = amount === null || amount === 0 ? null : direction === "tambah" ? amount : -amount;
  const after = item && delta !== null ? item.current_qty + delta : null;
  const tooMuch = after !== null && after < 0;
  const ready = item && delta !== null && !tooMuch && reason.trim().length > 0;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!item || delta === null) return;
    setBusy(true);
    setError(null);
    const result = await submitAdjustment({
      id_inventory: item.id_inventory,
      delta,
      reason,
      id_opname_session: sessionId,
    }).catch(() => null);
    if (!result) {
      setBusy(false);
      return setError("Tidak dapat terhubung ke server. Periksa koneksi Anda.");
    }
    if (!result.ok) {
      setBusy(false);
      return setError(result.error);
    }
    router.push(`/penyesuaian/${result.id}`);
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-5">
      {/* 1. The item */}
      <section className="flex flex-col gap-3">
        <h2 className="text-sm font-semibold">1. Item</h2>

        {lockedGudang === null && (
          <select
            value={gudang}
            onChange={(e) => {
              setGudang(e.target.value ? Number(e.target.value) : "");
              setItem(null);
              setHits([]);
              setQuery("");
            }}
            aria-label="Inventori"
            className={selectClass}
          >
            {units.length !== 1 && <option value="">Pilih inventori...</option>}
            {units.map((u) => (
              <option key={u.id_gudang} value={u.id_gudang}>
                {u.kind === "farmasi" ? `${u.nama_gudang} (Farmasi)` : u.nama_gudang}
              </option>
            ))}
          </select>
        )}

        {item ? (
          <div className="flex items-start justify-between gap-3 rounded-xl border border-border bg-surface-muted px-4 py-3">
            <div className="min-w-0">
              <p className="font-medium">{item.nama}</p>
              <p className="mt-0.5 text-sm text-muted">
                {item.lokasi} · Stok sistem {numberFormat.format(item.current_qty)} {item.satuan_jual}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setItem(null);
                setQuery("");
              }}
              className="shrink-0 text-sm font-medium text-primary hover:underline"
            >
              Ganti
            </button>
          </div>
        ) : (
          <>
            <Link href={scanHref("penyesuaian")} className={`${secondaryButtonClass} h-11 w-full`}>
              <ScanLineIcon className="size-4" /> Scan label QR
            </Link>
            <div className="relative">
              <SearchIcon className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                disabled={gudang === ""}
                placeholder={gudang === "" ? "Pilih inventori dulu" : "Cari nama item (minimal 2 huruf)..."}
                aria-label="Cari nama item"
                className={`${fieldClass} h-11 w-full pl-10 pr-10 disabled:opacity-60`}
              />
              {searching && <SpinnerIcon className="absolute right-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" />}
            </div>
            {query.trim().length >= 2 && !searching && (
              hits.length ? (
                <ul className="overflow-hidden rounded-xl border border-border">
                  {hits.map((h) => (
                    <li key={h.id_inventory} className="border-b border-border last:border-b-0">
                      <button
                        type="button"
                        onClick={() => setItem(h)}
                        className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-surface-muted"
                      >
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium">{h.nama}</span>
                          <span className="block truncate text-xs text-muted">
                            {h.lokasi} · Stok {numberFormat.format(h.current_qty)} {h.satuan_jual}
                          </span>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="px-1 text-sm text-muted">Tidak ada item yang cocok di inventori ini.</p>
              )
            )}
          </>
        )}
      </section>

      {/* 2. The change */}
      <section className="flex flex-col gap-3">
        <h2 className="text-sm font-semibold">2. Perubahan stok</h2>
        <div className="grid grid-cols-2 gap-1 rounded-xl bg-surface-muted p-1" role="group" aria-label="Arah perubahan">
          {(
            [
              ["tambah", "Tambah stok"],
              ["kurangi", "Kurangi stok"],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={direction === value}
              onClick={() => setDirection(value)}
              className={`rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                direction === value ? "bg-surface text-foreground shadow-sm" : "text-muted hover:text-foreground"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <label className="flex flex-col gap-1.5 text-sm font-medium">
          Jumlah{item ? ` (${item.satuan_jual})` : ""}
          <input
            type="number"
            inputMode="numeric"
            min={1}
            step={1}
            value={qty}
            onChange={(e) => setQty(e.target.value)}
            className={`${fieldClass} h-12 w-full px-3.5 text-lg font-semibold tabular-nums`}
          />
        </label>

        {item && (
          <div className="flex items-center justify-between rounded-xl bg-surface-muted px-4 py-3 text-sm">
            <span className="text-muted">Stok setelah disetujui</span>
            <span className={`font-semibold tabular-nums ${tooMuch ? "text-rose-700 dark:text-rose-400" : ""}`}>
              {numberFormat.format(item.current_qty)} → {after === null ? "—" : numberFormat.format(after)}
            </span>
          </div>
        )}
        {tooMuch && item && (
          <Alert tone="danger">
            Pengurangan melebihi stok sistem ({numberFormat.format(item.current_qty)} {item.satuan_jual}).
          </Alert>
        )}
      </section>

      {/* 3. Why */}
      <section className="flex flex-col gap-3">
        <h2 className="text-sm font-semibold">3. Alasan</h2>
        <textarea
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          rows={3}
          maxLength={500}
          placeholder="Contoh: barang yang selisih saat stock opname ternyata salah letak dan sudah ditemukan."
          aria-label="Alasan penyesuaian"
          className={`${fieldClass} w-full px-3.5 py-3`}
        />
        {sessionId && <p className="text-xs text-muted">Terkait sesi stock opname; tautannya ikut tersimpan.</p>}
      </section>

      {error && <Alert tone="danger">{error}</Alert>}

      <button type="submit" disabled={!ready || busy} className={`${primaryButtonClass} w-full`}>
        {busy && <SpinnerIcon className="size-4" />}
        Ajukan ke keuangan
      </button>
      <p className="-mt-2 text-center text-xs text-muted">Stok baru berubah setelah keuangan menyetujui.</p>
    </form>
  );
}
