import { numberFormat } from "@/components/history/parts";
import type { OpnameSessionStatus } from "@/lib/types";

export function StatusBadge({ status }: { status: OpnameSessionStatus }) {
  return status === "completed" ? (
    <span className="inline-flex whitespace-nowrap rounded-full bg-emerald-500/12 px-2.5 py-0.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
      Selesai
    </span>
  ) : (
    <span className="inline-flex whitespace-nowrap rounded-full bg-amber-500/15 px-2.5 py-0.5 text-xs font-medium text-amber-700 dark:text-amber-400">
      Berjalan
    </span>
  );
}

/** Items counted out of the items the inventory holds. */
export function Progress({ counted, total }: { counted: number; total: number }) {
  const percent = total > 0 ? Math.min(100, Math.round((counted / total) * 100)) : 0;
  return (
    <div className="min-w-32">
      <p className="text-sm tabular-nums">
        {numberFormat.format(counted)}
        <span className="text-muted"> / {numberFormat.format(total)} item</span>
      </p>
      <div
        role="progressbar"
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Item dihitung"
        className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-surface-muted"
      >
        <div className="h-full rounded-full bg-primary" style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}
