// How much a Mutasi or Pemakaian moves, worked out from what was typed: either
// the quantity itself ("jumlah") or the stock left afterwards ("sisa"). Shared
// by the single-item form and the table entry, so both check it the same way.

export type EntryMode = "jumlah" | "sisa";

const numberFormat = new Intl.NumberFormat("id-ID");

export type ResolvedEntry = {
  /** The amount moved (NaN while it can't be worked out from the stock left). */
  quantity: number;
  /** Why `quantity` can't be worked out from the stock left, when typed that way. */
  problem: string | null;
  /** Stock once this is saved, when known. */
  after: number | null;
};

/** `direction` is null until the type of mutasi is chosen. */
export function resolveEntry(mode: EntryMode, text: string, current: number, direction: "in" | "out" | null): ResolvedEntry {
  let quantity = Number(text);
  let problem: string | null = null;
  let after: number | null = null;

  if (mode === "jumlah") {
    if (direction && Number.isInteger(quantity) && quantity > 0) after = current + (direction === "in" ? quantity : -quantity);
  } else {
    const remaining = Number(text);
    quantity = NaN;
    if (text.trim() === "") problem = "Isi sisa stok.";
    else if (!Number.isInteger(remaining) || remaining < 0) problem = "Sisa stok harus bilangan bulat 0 atau lebih.";
    else if (direction) {
      const moved = direction === "out" ? current - remaining : remaining - current;
      if (moved <= 0) {
        problem =
          direction === "out"
            ? `Sisa stok harus lebih kecil dari stok sistem (${numberFormat.format(current)}) untuk barang keluar.`
            : `Sisa stok harus lebih besar dari stok sistem (${numberFormat.format(current)}) untuk barang masuk.`;
      } else {
        quantity = moved;
        after = remaining;
      }
    }
  }
  return { quantity, problem, after };
}
