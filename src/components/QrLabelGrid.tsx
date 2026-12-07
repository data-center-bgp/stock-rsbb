"use client";

import { useEffect, useState } from "react";
import { inventoryQrDataUrl } from "@/lib/qr";

export type QrLabel = {
  id: number;
  token: string;
  nama: string;
  lokasi: string;
  satuan: string;
  /** The inventory (gudang or unit) the stock belongs to. */
  gudang: string;
};

/** Set on <html> once every QR image is drawn: PrintButton waits for it. */
export const LABELS_READY_EVENT = "labels-ready";
export const LABELS_READY_ATTR = "labelsReady";

// QR images are generated in the browser: doing hundreds of them on the
// server blocks the (single-process) Next.js server for every other request.
export function QrLabelGrid({ labels }: { labels: QrLabel[] }) {
  const [images, setImages] = useState<Record<number, string>>({});

  useEffect(() => {
    let cancelled = false;
    const root = document.documentElement;
    const origin = window.location.origin;
    delete root.dataset[LABELS_READY_ATTR];
    // 300 px is sharp at the ~40 mm the label prints them at.
    Promise.all(labels.map(async (l) => [l.id, await inventoryQrDataUrl(l.token, origin, 300)] as const)).then((entries) => {
      if (cancelled) return;
      setImages(Object.fromEntries(entries));
      root.dataset[LABELS_READY_ATTR] = "true";
      window.dispatchEvent(new Event(LABELS_READY_EVENT));
    });
    return () => {
      cancelled = true;
      delete root.dataset[LABELS_READY_ATTR];
    };
  }, [labels]);

  // One label per item, laid out top to bottom: the QR, the item, then where
  // it is kept and whose inventory it belongs to. Three across on a printed page.
  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 print:grid-cols-3 print:gap-2">
      {labels.map((l) => (
        <div
          key={l.id}
          className="flex break-inside-avoid flex-col items-center gap-2 rounded border border-black/15 bg-white p-3 text-center text-black print:rounded-none print:border-black/40"
        >
          {images[l.id] ? (
            // eslint-disable-next-line @next/next/no-img-element -- data: URL, no benefit from next/image
            <img src={images[l.id]} alt={`QR ${l.nama}`} className="aspect-square w-full max-w-40" width={160} height={160} />
          ) : (
            <div className="aspect-square w-full max-w-40 bg-zinc-100" />
          )}

          <div className="w-full">
            <p className="line-clamp-3 text-[13px] font-semibold leading-snug">{l.nama}</p>
            <p className="mt-0.5 text-[11px] text-zinc-600">{l.satuan}</p>
          </div>

          <dl className="mt-auto w-full border-t border-black/15 pt-2 text-[11px] leading-snug">
            <dt className="text-[9px] uppercase tracking-wide text-zinc-500">Lokasi</dt>
            <dd className="font-medium">{l.lokasi || "—"}</dd>
            <dt className="mt-1.5 text-[9px] uppercase tracking-wide text-zinc-500">Inventori</dt>
            <dd className="font-medium">{l.gudang || "—"}</dd>
          </dl>
        </div>
      ))}
    </div>
  );
}
