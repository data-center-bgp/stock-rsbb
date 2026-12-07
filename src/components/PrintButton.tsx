"use client";

import { useEffect, useState } from "react";
import { LABELS_READY_ATTR, LABELS_READY_EVENT } from "@/components/QrLabelGrid";
import { PrinterIcon, SpinnerIcon } from "@/components/icons";
import { primaryButtonClass } from "@/components/ui";

// With `waitForLabels` the button stays disabled until QrLabelGrid has drawn
// every QR image: printing earlier gives grey squares instead of codes.
export function PrintButton({ waitForLabels = false }: { waitForLabels?: boolean }) {
  const [ready, setReady] = useState(!waitForLabels);

  useEffect(() => {
    if (!waitForLabels) return;
    const done = () => setReady(true);
    window.addEventListener(LABELS_READY_EVENT, done);
    // The grid may have finished before this mounted.
    const timer = setTimeout(() => {
      if (document.documentElement.dataset[LABELS_READY_ATTR] === "true") done();
    }, 0);
    return () => {
      clearTimeout(timer);
      window.removeEventListener(LABELS_READY_EVENT, done);
    };
  }, [waitForLabels]);

  return (
    <button
      type="button"
      onClick={() => window.print()}
      disabled={!ready}
      className={`${primaryButtonClass} print:hidden`}
    >
      {ready ? <PrinterIcon className="size-4" /> : <SpinnerIcon className="size-4" />}
      {ready ? "Cetak label" : "Menyiapkan label..."}
    </button>
  );
}
