"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { setSessionStatus } from "@/app/(app)/stock-opname/actions";
import { CheckCircleIcon, SpinnerIcon } from "@/components/icons";
import { Alert, primaryButtonClass, secondaryButtonClass } from "@/components/ui";

type Props = {
  id: string;
  status: "in_progress" | "completed";
  inventori: string;
  /** Items the inventory holds that this session has not counted. */
  uncounted: number;
};

// Finish a session (after a look at what is still uncounted), or reopen a
// finished one to add counts.
export function SessionActions({ id, status, inventori, uncounted }: Props) {
  const router = useRouter();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function change(next: "completed" | "in_progress") {
    setBusy(true);
    setError(null);
    const result = await setSessionStatus({ id, status: next }).catch(() => null);
    setBusy(false);
    if (!result) return setError("Tidak dapat terhubung ke server. Periksa koneksi Anda.");
    if (!result.ok) return setError(result.error);
    dialogRef.current?.close();
    router.refresh();
  }

  return (
    <div className="flex flex-col items-end gap-2">
      {status === "in_progress" ? (
        <button type="button" onClick={() => dialogRef.current?.showModal()} className={`${primaryButtonClass} h-10`}>
          <CheckCircleIcon className="size-4" />
          Selesaikan sesi
        </button>
      ) : (
        <button
          type="button"
          onClick={() => change("in_progress")}
          disabled={busy}
          className={`${secondaryButtonClass} h-10 px-4 text-sm`}
        >
          {busy && <SpinnerIcon className="size-4" />}
          Buka kembali
        </button>
      )}
      {error && status === "completed" && <Alert tone="danger">{error}</Alert>}

      <dialog
        ref={dialogRef}
        aria-labelledby="finish-session-title"
        className="m-auto w-[min(460px,calc(100vw-2rem))] rounded-2xl border border-border bg-surface p-0 text-foreground shadow-2xl backdrop:bg-black/50"
      >
        <div className="flex flex-col gap-4 p-5">
          <div>
            <h2 id="finish-session-title" className="text-lg font-semibold tracking-tight">
              Selesaikan sesi ini?
            </h2>
            <p className="mt-1 text-sm text-muted">
              Sesi di {inventori} ditutup dan tidak bisa menerima hitungan baru. Setelah ini Anda bisa membuat sesi baru, atau membuka sesi ini kembali selama tidak ada sesi lain yang berjalan.
            </p>
          </div>
          {uncounted > 0 && (
            <Alert tone="warning">
              Masih ada {uncounted} item yang belum dihitung di sesi ini. Item tersebut tidak ikut tercatat.
            </Alert>
          )}
          {error && <Alert tone="danger">{error}</Alert>}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => dialogRef.current?.close()}
              disabled={busy}
              className={`${secondaryButtonClass} h-10 px-4 text-sm`}
            >
              Batal
            </button>
            <button type="button" onClick={() => change("completed")} disabled={busy} className={`${primaryButtonClass} h-10`}>
              {busy && <SpinnerIcon className="size-4" />}
              Selesaikan
            </button>
          </div>
        </div>
      </dialog>
    </div>
  );
}
