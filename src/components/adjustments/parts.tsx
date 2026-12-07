import { ADJUSTMENT_STATUS, type AdjustmentStatus } from "@/lib/adjustments";

export function AdjustmentBadge({ status }: { status: AdjustmentStatus }) {
  const { label, className } = ADJUSTMENT_STATUS[status];
  return (
    <span className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ${className}`}>{label}</span>
  );
}
