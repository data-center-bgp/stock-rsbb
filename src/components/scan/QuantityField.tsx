"use client";

import { useState } from "react";
import { numberFormat } from "@/components/history/parts";
import { fieldClass } from "@/components/ui";

type Mode = "jumlah" | "sisa";

/**
 * The amount of a Mutasi or Pemakaian, entered either as the quantity moved or
 * as the stock left afterwards (counting what is on the shelf is often easier
 * than working out how much went). Either way `quantity` is the amount moved,
 * so saving and validation don't care which way it was typed.
 *
 * `direction` is null until the type of mutasi is chosen.
 */
export function useQuantityEntry(current: number, direction: "in" | "out" | null, initial = "") {
  const [mode, setMode] = useState<Mode>("jumlah");
  const [text, setText] = useState(initial);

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

  return {
    mode,
    text,
    setText,
    setMode(next: Mode) {
      setMode(next);
      setText(next === "jumlah" ? initial : "");
    },
    reset() {
      setMode("jumlah");
      setText(initial);
    },
    /** The amount moved (NaN while it can't be worked out). */
    quantity,
    /** Why `quantity` can't be worked out from the stock left, when typed that way. */
    problem,
    /** Stock once this is saved, when known. */
    after,
  };
}

export type QuantityEntry = ReturnType<typeof useQuantityEntry>;

export function QuantityField({
  entry,
  current,
  unit,
  label,
  stockLabel = "Stok sistem",
}: {
  entry: QuantityEntry;
  current: number;
  unit: string;
  /** Label of the quantity input, e.g. "Jumlah". */
  label: string;
  stockLabel?: string;
}) {
  const sisa = entry.mode === "sisa";
  const change = entry.after === null ? null : entry.after - current;
  return (
    <div className="flex flex-col gap-1.5">
      <div className="grid grid-cols-2 gap-1 rounded-xl bg-surface-muted p-1" role="group" aria-label="Cara mengisi jumlah">
        {(
          [
            ["jumlah", "Isi jumlah"],
            ["sisa", "Isi sisa stok"],
          ] as const
        ).map(([value, text]) => (
          <button
            key={value}
            type="button"
            aria-pressed={entry.mode === value}
            onClick={() => entry.setMode(value)}
            className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
              entry.mode === value ? "bg-surface text-foreground shadow-sm" : "text-muted hover:text-foreground"
            }`}
          >
            {text}
          </button>
        ))}
      </div>

      <label htmlFor="quantity" className="mt-1 text-sm font-medium">
        {sisa ? `Sisa stok setelah ini (${unit})` : `${label} (${unit})`}
      </label>
      <input
        id="quantity"
        type="number"
        inputMode="numeric"
        min={sisa ? 0 : 1}
        step={1}
        value={entry.text}
        onChange={(e) => entry.setText(e.target.value)}
        className={`${fieldClass} h-12 w-full px-3.5 text-lg font-semibold tabular-nums`}
      />

      <div className="flex items-center justify-between rounded-xl bg-surface-muted px-4 py-3 text-sm">
        <span className="text-muted">{stockLabel}</span>
        <span className="font-semibold tabular-nums">
          {numberFormat.format(current)}
          {entry.after !== null && change !== null && (
            <>
              {" → "}
              {numberFormat.format(entry.after)}{" "}
              <span className={change > 0 ? "text-emerald-700 dark:text-emerald-400" : "text-rose-700 dark:text-rose-400"}>
                ({change > 0 ? `+${numberFormat.format(change)}` : `−${numberFormat.format(-change)}`})
              </span>
            </>
          )}{" "}
          <span className="text-xs font-normal text-muted">{unit}</span>
        </span>
      </div>
    </div>
  );
}
