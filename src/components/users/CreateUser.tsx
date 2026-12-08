"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createUser } from "@/app/(app)/users/actions";
import { PlusIcon, SpinnerIcon } from "@/components/icons";
import { Alert, fieldClass, primaryButtonClass, secondaryButtonClass } from "@/components/ui";
import { ROLE_OPTIONS, UNIT_GROUPS, selectClass } from "@/components/users/UserAccessRow";

type Unit = { id_gudang: number; nama_gudang: string; kind: string };
/** `password` is null when the email already had an account: only the profile was added. */
type Created = { email: string; fullName: string; password: string | null };

const ROLES = ROLE_OPTIONS.filter((o) => o.value !== "");

/** "Tambah pengguna" button plus the dialog that creates a login with a one-time password. */
export function CreateUser({ units }: { units: Unit[] }) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const added = useRef(false);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("");
  const [unit, setUnit] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<Created | null>(null);
  const [copied, setCopied] = useState<"password" | "message" | null>(null);

  function clearForm() {
    setFullName("");
    setEmail("");
    setRole("");
    setUnit("");
    setError(null);
    setCreated(null);
    setCopied(null);
  }

  function onClose() {
    // The one-time password only lives in this dialog: closing it forgets it.
    clearForm();
    if (added.current) {
      added.current = false;
      router.refresh();
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const result = await createUser({ fullName, email, role, unitId: role === "staff" ? Number(unit) : null });
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    added.current = true;
    setCreated({ email: result.email, fullName: result.fullName, password: result.existing ? null : result.password });
  }

  async function copy(kind: "password" | "message") {
    if (!created?.password) return;
    const text =
      kind === "password"
        ? created.password
        : `Akun Stock RSBB untuk ${created.fullName}\nAlamat: ${location.origin}\nEmail: ${created.email}\nPassword sementara: ${created.password}\n\nSaat masuk pertama kali, Anda diminta membuat password baru.`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(kind);
    } catch {
      setCopied(null);
    }
  }

  const missingUnit = role === "staff" && !unit;
  const canSubmit = fullName.trim() && email.trim() && role && !missingUnit && !busy;

  return (
    <>
      <button type="button" onClick={() => dialog.current?.showModal()} className={`${primaryButtonClass} !h-10 px-3.5`}>
        <PlusIcon className="size-4" />
        Tambah pengguna
      </button>

      <dialog
        ref={dialog}
        onClose={onClose}
        onClick={(e) => {
          // A click on the backdrop lands on the <dialog> element itself.
          if (e.target === dialog.current) dialog.current?.close();
        }}
        aria-labelledby="create-user-title"
        className="m-auto w-[min(32rem,calc(100vw-2rem))] rounded-2xl border border-border bg-surface p-0 text-foreground shadow-2xl backdrop:bg-black/50"
      >
        <div className="flex flex-col gap-5 p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 id="create-user-title" className="text-lg font-semibold tracking-tight">
                Tambah pengguna
              </h2>
              <p className="mt-0.5 text-sm text-muted">Akun dibuat dengan password sementara. Orangnya membuat password sendiri saat masuk pertama kali.</p>
            </div>
            <button type="button" onClick={() => dialog.current?.close()} className={`${secondaryButtonClass} h-8 shrink-0 px-3 text-sm`}>
              Tutup
            </button>
          </div>

          {created && created.password === null ? (
            <div className="flex flex-col gap-3">
              <Alert tone="success">
                {created.fullName} ditambahkan ke daftar. Email <strong>{created.email}</strong> sudah punya akun, jadi password-nya tidak
                diubah: orangnya masuk dengan password yang sudah ia miliki.
              </Alert>
              <p className="text-sm text-muted">Bila ia lupa password, buka Kelola akun pada barisnya lalu buat password sementara.</p>
              <div>
                <button type="button" onClick={clearForm} className={`${secondaryButtonClass} h-10 px-4 text-sm`}>
                  Tambah pengguna lain
                </button>
              </div>
            </div>
          ) : created ? (
            <div className="flex flex-col gap-3">
              <Alert tone="success">
                Akun {created.fullName} dibuat. Berikan password sementara ini sekarang; setelah jendela ditutup tidak bisa dilihat lagi.
              </Alert>
              <dl className="grid grid-cols-[5rem_1fr] gap-x-3 gap-y-2 text-sm">
                <dt className="text-muted">Email</dt>
                <dd className="break-all font-medium">{created.email}</dd>
                <dt className="text-muted">Password</dt>
                <dd className="flex items-center gap-2">
                  <code className="flex-1 select-all rounded-lg bg-surface-muted px-3 py-2 text-center font-mono text-lg tracking-wider">{created.password}</code>
                  <button type="button" onClick={() => copy("password")} className={`${secondaryButtonClass} h-10 px-3 text-sm`}>
                    {copied === "password" ? "Tersalin" : "Salin"}
                  </button>
                </dd>
              </dl>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => copy("message")} className={`${primaryButtonClass} h-10 px-4`}>
                  {copied === "message" ? "Pesan tersalin" : "Salin sebagai pesan"}
                </button>
                <button type="button" onClick={clearForm} className={`${secondaryButtonClass} h-10 px-4 text-sm`}>
                  Tambah pengguna lain
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={submit} className="flex flex-col gap-4">
              {error && <Alert tone="danger">{error}</Alert>}

              <label className="flex flex-col gap-1.5 text-sm font-medium">
                Nama lengkap
                <input value={fullName} onChange={(e) => setFullName(e.target.value)} required autoComplete="off" className={`${fieldClass} h-10 px-3 font-normal`} />
              </label>

              <label className="flex flex-col gap-1.5 text-sm font-medium">
                Email
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  autoComplete="off"
                  placeholder="nama@perusahaan.com"
                  className={`${fieldClass} h-10 px-3 font-normal`}
                />
              </label>

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="flex flex-col gap-1.5 text-sm font-medium">
                  Peran
                  <select value={role} onChange={(e) => setRole(e.target.value)} required className={`${selectClass} font-normal`}>
                    <option value="">Pilih peran...</option>
                    {ROLES.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex flex-col gap-1.5 text-sm font-medium">
                  Inventori
                  <select value={role === "staff" ? unit : ""} onChange={(e) => setUnit(e.target.value)} disabled={role !== "staff"} className={`${selectClass} font-normal`}>
                    <option value="">{role === "staff" ? "Pilih inventori..." : "Semua inventori"}</option>
                    {UNIT_GROUPS.map((g) => (
                      <optgroup key={g.kind} label={g.label}>
                        {units
                          .filter((u) => u.kind === g.kind)
                          .map((u) => (
                            <option key={u.id_gudang} value={u.id_gudang}>
                              {u.nama_gudang}
                            </option>
                          ))}
                      </optgroup>
                    ))}
                  </select>
                </label>
              </div>
              {missingUnit && <p className="-mt-2 text-xs text-amber-700 dark:text-amber-400">Staf harus diberi inventori.</p>}

              <button type="submit" disabled={!canSubmit} className={`${primaryButtonClass} h-11`}>
                {busy ? <SpinnerIcon className="size-4" /> : "Buat akun"}
              </button>
            </form>
          )}
        </div>
      </dialog>
    </>
  );
}
