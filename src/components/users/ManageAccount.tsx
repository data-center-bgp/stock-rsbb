"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { changeUserEmail, resetUserPassword } from "@/app/(app)/users/actions";
import { SpinnerIcon } from "@/components/icons";
import { Alert, fieldClass, primaryButtonClass, secondaryButtonClass } from "@/components/ui";

type Step = "idle" | "confirm" | "working" | "done";

/** "Kelola" button plus the dialog for changing a person's email and resetting their password. */
export function ManageAccount({ userId, email, label }: { userId: string; email: string; label: string }) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [newEmail, setNewEmail] = useState(email);
  const [emailState, setEmailState] = useState<{ kind: "idle" | "saving" | "saved" | "error"; message?: string }>({ kind: "idle" });
  const [step, setStep] = useState<Step>("idle");
  const [password, setPassword] = useState<string | null>(null);
  const [resetError, setResetError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const changed = useRef(false);

  function reset() {
    // The one-time password only lives in this dialog: closing it forgets it.
    setPassword(null);
    setStep("idle");
    setResetError(null);
    setCopied(false);
    setEmailState({ kind: "idle" });
    setNewEmail(email);
    if (changed.current) {
      changed.current = false;
      router.refresh();
    }
  }

  async function saveEmail() {
    setEmailState({ kind: "saving" });
    const result = await changeUserEmail(userId, newEmail);
    if (!result.ok) {
      setEmailState({ kind: "error", message: result.error });
      return;
    }
    changed.current = true;
    setNewEmail(result.email);
    setEmailState({ kind: "saved", message: `Email diubah. ${label} kini masuk dengan ${result.email}.` });
  }

  async function doReset() {
    setStep("working");
    setResetError(null);
    const result = await resetUserPassword(userId);
    if (!result.ok) {
      setStep("idle");
      setResetError(result.error);
      return;
    }
    setPassword(result.password);
    setStep("done");
  }

  async function copy() {
    if (!password) return;
    try {
      await navigator.clipboard.writeText(password);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  const emailDirty = newEmail.trim().toLowerCase() !== email.toLowerCase();

  return (
    <>
      <button
        type="button"
        onClick={() => dialog.current?.showModal()}
        className={`${secondaryButtonClass} h-8 px-2.5 text-xs md:w-24`}
        aria-label={`Kelola akun ${email}`}
      >
        Kelola akun
      </button>

      <dialog
        ref={dialog}
        onClose={reset}
        onClick={(e) => {
          // A click on the backdrop lands on the <dialog> element itself.
          if (e.target === dialog.current) dialog.current?.close();
        }}
        aria-labelledby={`manage-${userId}`}
        className="m-auto w-[min(32rem,calc(100vw-2rem))] rounded-2xl border border-border bg-surface p-0 text-foreground shadow-2xl backdrop:bg-black/50"
      >
        <div className="flex flex-col gap-6 p-6">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <h2 id={`manage-${userId}`} className="text-lg font-semibold tracking-tight">
                Kelola akun
              </h2>
              <p className="mt-0.5 truncate text-sm text-muted">{label}</p>
            </div>
            <button type="button" onClick={() => dialog.current?.close()} className={`${secondaryButtonClass} h-8 shrink-0 px-3 text-sm`}>
              Tutup
            </button>
          </div>

          <section className="flex flex-col gap-2">
            <h3 className="text-sm font-semibold">Ubah email</h3>
            <p className="text-sm text-muted">Email dipakai untuk masuk. Perubahan langsung berlaku, tanpa email konfirmasi.</p>
            <div className="flex gap-2">
              <input
                type="email"
                value={newEmail}
                onChange={(e) => {
                  setNewEmail(e.target.value);
                  if (emailState.kind !== "saving") setEmailState({ kind: "idle" });
                }}
                aria-label="Email baru"
                className={`${fieldClass} h-10 min-w-0 flex-1 px-3`}
              />
              <button type="button" onClick={saveEmail} disabled={!emailDirty || emailState.kind === "saving"} className={`${primaryButtonClass} h-10 px-4`}>
                {emailState.kind === "saving" ? <SpinnerIcon className="size-4" /> : "Simpan email"}
              </button>
            </div>
            {emailState.kind === "saved" && <Alert tone="success">{emailState.message}</Alert>}
            {emailState.kind === "error" && <Alert tone="danger">{emailState.message}</Alert>}
          </section>

          <section className="flex flex-col gap-2 border-t border-border pt-5">
            <h3 className="text-sm font-semibold">Reset password</h3>
            <p className="text-sm text-muted">
              Membuat password sementara untuk diberikan ke orangnya. Saat masuk berikutnya, ia harus membuat password baru
              sendiri. Password lamanya tidak berlaku lagi.
            </p>

            {step === "idle" && (
              <div>
                <button type="button" onClick={() => setStep("confirm")} className={`${secondaryButtonClass} h-10 px-4 text-sm`}>
                  Buat password sementara
                </button>
              </div>
            )}

            {step === "confirm" && (
              <Alert tone="warning">
                <p>
                  Reset password <strong>{label}</strong>? Password lamanya langsung tidak berlaku.
                </p>
                <div className="mt-3 flex gap-2">
                  <button type="button" onClick={doReset} className={`${primaryButtonClass} h-9 px-4`}>
                    Ya, reset
                  </button>
                  <button type="button" onClick={() => setStep("idle")} className={`${secondaryButtonClass} h-9 px-4 text-sm`}>
                    Batal
                  </button>
                </div>
              </Alert>
            )}

            {step === "working" && (
              <p className="flex items-center gap-2 text-sm text-muted">
                <SpinnerIcon className="size-4" /> Membuat password...
              </p>
            )}

            {step === "done" && password && (
              <div className="flex flex-col gap-2 rounded-xl border border-primary/30 bg-primary/5 p-4">
                <p className="text-sm font-medium">Password sementara untuk {label}</p>
                <div className="flex items-center gap-2">
                  <code className="flex-1 select-all rounded-lg bg-surface px-3 py-2 text-center font-mono text-lg tracking-wider">{password}</code>
                  <button type="button" onClick={copy} className={`${secondaryButtonClass} h-10 px-3 text-sm`}>
                    {copied ? "Tersalin" : "Salin"}
                  </button>
                </div>
                <p className="text-xs text-amber-700 dark:text-amber-400">
                  Ini hanya tampil sekali. Berikan ke orangnya sekarang; menutup jendela ini menghapusnya dari layar. Bila hilang,
                  buat yang baru.
                </p>
              </div>
            )}

            {resetError && <Alert tone="danger">{resetError}</Alert>}
          </section>
        </div>
      </dialog>
    </>
  );
}
