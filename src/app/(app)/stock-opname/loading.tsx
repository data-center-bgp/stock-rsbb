import { SpinnerIcon } from "@/components/icons";

// Shown while a Stock Opname page loads its data, so a click on the menu
// answers at once instead of seeming stuck.
export default function Loading() {
  return (
    <p className="flex items-center justify-center gap-2 py-24 text-sm text-muted">
      <SpinnerIcon className="size-4" /> Memuat stock opname...
    </p>
  );
}
