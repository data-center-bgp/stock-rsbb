"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { startOpnameSession } from "@/app/(app)/stock-opname/actions";
import { PlusIcon, SpinnerIcon } from "@/components/icons";
import { Alert, fieldClass, primaryButtonClass, secondaryButtonClass } from "@/components/ui";

type Unit = { id_gudang: number; nama_gudang: string; kind: string };

// Starts a session: pick the inventory (a master has all, staff only their
// own), then go to the new session to begin counting. An inventory that
// already has a running session is listed but can't be chosen.
export function NewSessionButton({ units, openGudangs }: { units: Unit[]; openGudangs: number[] }) {
  const router = useRouter();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const available = units.filter((u) => !openGudangs.includes(u.id_gudang));
  const [gudang, setGudang] = useState<number | "">("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function open() {
    setError(null);
    // One choice: nothing to pick.
    setGudang(available.length === 1 ? available[0].id_gudang : "");
    dialogRef.current?.showModal();
  }

  async function create() {
    if (gudang === "") return;
    setBusy(true);
    setError(null);
    const result = await startOpnameSession({ id_gudang: gudang }).catch(() => null);
    if (!result) {
      setBusy(false);
      return setError("Tidak dapat terhubung ke server. Periksa koneksi Anda.");
    }
    if (!result.ok) {
      setBusy(false);
      return setError(result.error);
    }
    router.push(`/stock-opname/${result.id}`);
  }

  return (
    <>
      <button type="button" onClick={open} className={`${primaryButtonClass} h-10`}>
        <PlusIcon className="size-4" />
        Buat sesi baru
      </button>

      <dialog
        ref={dialogRef}
        aria-labelledby="new-session-title"
        className="m-auto w-[min(460px,calc(100vw-2rem))] rounded-2xl border border-border bg-surface p-0 text-foreground shadow-2xl backdrop:bg-black/50"
      >
        <div className="flex flex-col gap-4 p-5">
          <div>
            <h2 id="new-session-title" className="text-lg font-semibold tracking-tight">
              Buat sesi stock opname
            </h2>
            <p className="mt-1 text-sm text-muted">
              Hitungan disimpan ke sesi yang sedang berjalan di inventori. Satu inventori hanya punya satu sesi berjalan.
            </p>
          </div>

          {available.length === 0 ? (
            <Alert tone="warning">
              Semua inventori sudah punya sesi berjalan. Selesaikan sesi yang ada untuk membuat yang baru.
            </Alert>
          ) : (
            <label className="flex flex-col gap-1.5 text-sm font-medium">
              Inventori
              <select
                value={gudang}
                onChange={(e) => setGudang(e.target.value ? Number(e.target.value) : "")}
                className={`${fieldClass} h-11 w-full cursor-pointer px-3`}
              >
                {available.length > 1 && <option value="">Pilih inventori...</option>}
                {units.map((u) => {
                  const running = openGudangs.includes(u.id_gudang);
                  return (
                    <option key={u.id_gudang} value={u.id_gudang} disabled={running}>
                      {u.kind === "farmasi" ? `${u.nama_gudang} (Farmasi)` : u.nama_gudang}
                      {running ? " — sudah ada sesi berjalan" : ""}
                    </option>
                  );
                })}
              </select>
            </label>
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
            <button
              type="button"
              onClick={create}
              disabled={busy || gudang === ""}
              className={`${primaryButtonClass} h-10`}
            >
              {busy && <SpinnerIcon className="size-4" />}
              Buat sesi
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}
