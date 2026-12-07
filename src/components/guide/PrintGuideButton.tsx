"use client";

import { PrinterIcon } from "@/components/icons";
import { secondaryButtonClass } from "@/components/ui";

export function PrintGuideButton() {
  return (
    <button type="button" onClick={() => window.print()} className={`${secondaryButtonClass} h-10 px-3.5 text-sm print:hidden`}>
      <PrinterIcon className="size-4" />
      Cetak / simpan PDF
    </button>
  );
}
