"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { fieldClass } from "@/components/ui";

type Unit = { id_gudang: number; nama_gudang: string };

const selectClass = `${fieldClass} h-10 cursor-pointer pl-3 pr-8`;
const dateClass = `${fieldClass} h-10 px-3`;

// Filters live in the URL (like Riwayat), so a filtered list can be shared or
// reloaded. The inventory picker is only for people who see more than one.
export function SessionFilters({ units }: { units: Unit[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const get = (key: string) => searchParams.get(key) ?? "";

  function update(changes: Record<string, string>) {
    const params = new URLSearchParams(searchParams);
    for (const [key, value] of Object.entries(changes)) {
      if (value) params.set(key, value);
      else params.delete(key);
    }
    params.delete("page"); // any filter change starts from the first page
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }

  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
      {units.length > 1 && (
        <select
          value={get("unit")}
          onChange={(e) => update({ unit: e.target.value })}
          aria-label="Inventori"
          className={selectClass}
        >
          <option value="">Semua inventori</option>
          {units.map((u) => (
            <option key={u.id_gudang} value={u.id_gudang}>
              {u.nama_gudang}
            </option>
          ))}
        </select>
      )}
      <select
        value={get("status")}
        onChange={(e) => update({ status: e.target.value })}
        aria-label="Status sesi"
        className={selectClass}
      >
        <option value="">Semua status</option>
        <option value="in_progress">Berjalan</option>
        <option value="completed">Selesai</option>
      </select>
      <div className="flex items-center gap-2">
        <input
          type="date"
          value={get("from")}
          max={get("to") || undefined}
          onChange={(e) => update({ from: e.target.value })}
          aria-label="Dari tanggal"
          className={dateClass}
        />
        <span className="text-sm text-muted">–</span>
        <input
          type="date"
          value={get("to")}
          min={get("from") || undefined}
          onChange={(e) => update({ to: e.target.value })}
          aria-label="Sampai tanggal"
          className={dateClass}
        />
      </div>
    </div>
  );
}
