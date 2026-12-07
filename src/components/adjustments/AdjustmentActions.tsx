"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { cancelAdjustment, decideAdjustment } from "@/app/(app)/penyesuaian/actions";
import { SpinnerIcon } from "@/components/icons";
import { Alert, fieldClass, primaryButtonClass, secondaryButtonClass } from "@/components/ui";

type Props = {
  id: string;
  /** Finance: approve or reject. */
  canDecide: boolean;
  /** The submitter or a master: withdraw it. */
  canCancel: boolean;
  /** What approving does, for the confirmation: "Stok Paracetamol: 10 → 8". */
  effect: string;
};

const dialogClass =
  "m-auto w-[min(460px,calc(100vw-2rem))] rounded-2xl border border-border bg-surface p-0 text-foreground shadow-2xl backdrop:bg-black/50";

// The buttons of a pending request, each behind a confirmation: approving
// moves stock, rejecting needs a reason, cancelling withdraws the request.
export function AdjustmentActions({ id, canDecide, canCancel, effect }: Props) {
  const router = useRouter();
  const approveRef = useRef<HTMLDialogElement>(null);
  const rejectRef = useRef<HTMLDialogElement>(null);
  const cancelRef = useRef<HTMLDialogElement>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(action: () => Promise<{ ok: true } | { ok: false; error: string }>, dialog: HTMLDialogElement | null) {
    setBusy(true);
    setError(null);
    const result = await action().catch(() => null);
    setBusy(false);
    if (!result) return setError("Tidak dapat terhubung ke server. Periksa koneksi Anda.");
    if (!result.ok) return setError(result.error);
    dialog?.close();
    router.refresh();
  }

  function open(ref: React.RefObject<HTMLDialogElement | null>) {
    setError(null);
    ref.current?.showModal();
  }

  const closeButton = (ref: React.RefObject<HTMLDialogElement | null>) => (
    <button type="button" onClick={() => ref.current?.close()} disabled={busy} className={`${secondaryButtonClass} h-10 px-4 text-sm`}>
      Batal
    </button>
  );

  return (
    <div className="flex flex-wrap items-center gap-2">
      {canDecide && (
        <>
          <button type="button" onClick={() => open(approveRef)} className={`${primaryButtonClass} h-10`}>
            Setujui
          </button>
          <button type="button" onClick={() => open(rejectRef)} className={`${secondaryButtonClass} h-10 px-4 text-sm`}>
            Tolak
          </button>
        </>
      )}
      {canCancel && (
        <button type="button" onClick={() => open(cancelRef)} className={`${secondaryButtonClass} h-10 px-4 text-sm`}>
          Batalkan pengajuan
        </button>
      )}

      <dialog ref={approveRef} aria-labelledby="approve-title" className={dialogClass}>
        <div className="flex flex-col gap-4 p-5">
          <div>
            <h2 id="approve-title" className="text-lg font-semibold tracking-tight">
              Setujui penyesuaian ini?
            </h2>
            <p className="mt-1 text-sm text-muted">
              Stok berubah sekarang juga dan tercatat di riwayat item. {effect}
            </p>
          </div>
          {error && <Alert tone="danger">{error}</Alert>}
          <div className="flex justify-end gap-2">
            {closeButton(approveRef)}
            <button
              type="button"
              disabled={busy}
              onClick={() => run(() => decideAdjustment({ id, approve: true, note: null }), approveRef.current)}
              className={`${primaryButtonClass} h-10`}
            >
              {busy && <SpinnerIcon className="size-4" />}
              Setujui
            </button>
          </div>
        </div>
      </dialog>

      <dialog ref={rejectRef} aria-labelledby="reject-title" className={dialogClass}>
        <div className="flex flex-col gap-4 p-5">
          <div>
            <h2 id="reject-title" className="text-lg font-semibold tracking-tight">
              Tolak penyesuaian ini?
            </h2>
            <p className="mt-1 text-sm text-muted">Stok tidak berubah. Pengaju akan melihat alasan penolakan.</p>
          </div>
          <label className="flex flex-col gap-1.5 text-sm font-medium">
            Alasan penolakan
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={3}
              maxLength={500}
              className={`${fieldClass} w-full px-3.5 py-3 font-normal`}
            />
          </label>
          {error && <Alert tone="danger">{error}</Alert>}
          <div className="flex justify-end gap-2">
            {closeButton(rejectRef)}
            <button
              type="button"
              disabled={busy || !note.trim()}
              onClick={() => run(() => decideAdjustment({ id, approve: false, note }), rejectRef.current)}
              className={`${primaryButtonClass} h-10`}
            >
              {busy && <SpinnerIcon className="size-4" />}
              Tolak
            </button>
          </div>
        </div>
      </dialog>

      <dialog ref={cancelRef} aria-labelledby="cancel-title" className={dialogClass}>
        <div className="flex flex-col gap-4 p-5">
          <div>
            <h2 id="cancel-title" className="text-lg font-semibold tracking-tight">
              Batalkan pengajuan ini?
            </h2>
            <p className="mt-1 text-sm text-muted">Pengajuan ditarik kembali dan tidak perlu diputuskan keuangan. Stok tidak berubah.</p>
          </div>
          {error && <Alert tone="danger">{error}</Alert>}
          <div className="flex justify-end gap-2">
            {closeButton(cancelRef)}
            <button
              type="button"
              disabled={busy}
              onClick={() => run(() => cancelAdjustment({ id }), cancelRef.current)}
              className={`${primaryButtonClass} h-10`}
            >
              {busy && <SpinnerIcon className="size-4" />}
              Batalkan pengajuan
            </button>
          </div>
        </div>
      </dialog>
    </div>
  );
}
