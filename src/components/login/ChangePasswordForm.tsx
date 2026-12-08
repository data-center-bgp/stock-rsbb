"use client";

import { useState } from "react";
import { changeFirstPassword } from "@/app/ganti-password/actions";
import { EyeIcon, EyeOffIcon, LockIcon, SpinnerIcon } from "@/components/icons";
import { Alert, inputClass, primaryButtonClass } from "@/components/ui";
import { MIN_PASSWORD_LENGTH, validateNewPassword } from "@/lib/passwords";

export function ChangePasswordForm() {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const invalid = validateNewPassword(password, confirm);
    if (invalid) {
      setError(invalid);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const result = await changeFirstPassword(password, confirm);
      if (!result.ok) {
        setError(result.error);
        setLoading(false);
        return;
      }
      // A full page load, not a client navigation: the session was replaced on the server, so
      // the page must start over instead of reusing the old session held in memory. Landing as
      // after signing in: phones are for data input, the dashboard is a desktop page.
      window.location.assign(result.signedIn ? (matchMedia("(min-width: 1024px)").matches ? "/dashboard" : "/input") : "/login");
    } catch {
      setError("Tidak dapat terhubung ke server. Periksa koneksi internet Anda.");
      setLoading(false);
    }
  }

  const field = (id: string, label: string, value: string, set: (v: string) => void, autoFocus = false) => (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <div className="relative">
        <LockIcon className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" />
        <input
          id={id}
          type={show ? "text" : "password"}
          autoComplete="new-password"
          required
          autoFocus={autoFocus}
          value={value}
          onChange={(e) => set(e.target.value)}
          className={`${inputClass} pl-10 pr-11`}
        />
        {id === "new-password" && (
          <button
            type="button"
            onClick={() => setShow((v) => !v)}
            aria-label={show ? "Sembunyikan password" : "Tampilkan password"}
            aria-pressed={show}
            className="absolute right-1.5 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-lg text-muted transition-colors hover:bg-surface-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary"
          >
            {show ? <EyeOffIcon className="size-4" /> : <EyeIcon className="size-4" />}
          </button>
        )}
      </div>
    </div>
  );

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5">
      {error && <Alert tone="danger">{error}</Alert>}
      {field("new-password", "Password baru", password, setPassword, true)}
      {field("confirm-password", "Ulangi password baru", confirm, setConfirm)}
      <p className="text-xs text-muted">Minimal {MIN_PASSWORD_LENGTH} karakter, dan harus berbeda dari password sementara.</p>
      <button type="submit" disabled={loading} className={`${primaryButtonClass} w-full`}>
        {loading && <SpinnerIcon className="size-4" />}
        {loading ? "Menyimpan..." : "Simpan password baru"}
      </button>
    </form>
  );
}
