"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { LockIcon, SpinnerIcon } from "@/components/icons";
import { Alert, fieldClass, primaryButtonClass, secondaryButtonClass } from "@/components/ui";

type Props = { idBarang: number; sourceId: number | null; nama: string };

const normalize = (s: string) => s.trim().replace(/\s+/g, " ");

// Master only (the item RLS lets only a master write). Changes the name and
// nothing else: the ID Barang is shown locked and is never sent, so imports
// and the RS's own records keep matching the item by its ID.
export function RenameItem({ idBarang, sourceId, nama }: Props) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(nama);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function cancel() {
    setEditing(false);
    setValue(nama);
    setError(null);
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const next = normalize(value);
    if (!next) return setError("Nama barang tidak boleh kosong.");
    if (next.length > 200) return setError("Nama barang maksimal 200 karakter.");
    if (next === nama) return cancel();

    setBusy(true);
    setError(null);
    const supabase = createClient();
    // Another item already called this would make the two hard to tell apart
    // (and Impor Item Unit matches rows without an ID by name).
    const { data: same, error: lookupError } = await supabase
      .from("item")
      .select("id_barang, id_barang_source")
      .ilike("nama", next.replace(/[\\%_]/g, "\\$&"))
      .neq("id_barang", idBarang)
      .limit(1);
    if (lookupError) {
      setBusy(false);
      return setError(lookupError.message);
    }
    if (same?.length) {
      setBusy(false);
      const other = same[0].id_barang_source;
      return setError(`Nama itu sudah dipakai barang lain${other != null ? ` (ID ${other})` : ""}.`);
    }

    const { data, error } = await supabase.from("item").update({ nama: next }).eq("id_barang", idBarang).select("id_barang");
    setBusy(false);
    if (error) return setError(error.message);
    // RLS hides the row from a non-master's update instead of raising.
    if (!data?.length) return setError("Nama tidak tersimpan: hanya master yang dapat mengubah nama barang.");
    setEditing(false);
    router.refresh();
  }

  if (!editing)
    return (
      <button type="button" onClick={() => setEditing(true)} className={`${secondaryButtonClass} h-8 px-3 text-xs`}>
        Ubah nama barang
      </button>
    );

  return (
    <form onSubmit={save} className="rounded-xl border border-border bg-surface p-3">
      <div className="flex flex-wrap items-end gap-3">
        <label className="w-36 shrink-0">
          <span className="mb-1 flex items-center gap-1 text-xs font-medium text-muted">
            ID Barang <LockIcon className="size-3" />
          </span>
          <input
            value={sourceId ?? "—"}
            readOnly
            disabled
            title="ID Barang dikunci dan tidak dapat diubah."
            className={`${fieldClass} h-9 w-full cursor-not-allowed px-3 tabular-nums opacity-70`}
          />
        </label>
        <label className="min-w-0 flex-1">
          <span className="mb-1 block text-xs font-medium text-muted">Nama barang</span>
          <input
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={(e) => e.key === "Escape" && cancel()}
            maxLength={200}
            autoFocus
            className={`${fieldClass} h-9 w-full px-3`}
          />
        </label>
        <div className="flex gap-2">
          <button type="submit" disabled={busy} className={`${primaryButtonClass} h-9 px-3 text-sm`}>
            {busy ? <SpinnerIcon className="size-4" /> : "Simpan"}
          </button>
          <button type="button" onClick={cancel} disabled={busy} className={`${secondaryButtonClass} h-9 px-3 text-sm`}>
            Batal
          </button>
        </div>
      </div>
      <p className="mt-2 text-xs text-muted">Nama baru berlaku di semua inventori yang memegang barang ini. ID Barang tetap.</p>
      {error && (
        <div className="mt-2">
          <Alert tone="danger">{error}</Alert>
        </div>
      )}
    </form>
  );
}
