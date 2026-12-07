"use client";

import { useEffect, useRef, useState } from "react";
import { DownloadIcon, SpinnerIcon } from "@/components/icons";
import { cardClass, primaryButtonClass, secondaryButtonClass } from "@/components/ui";

// Chrome and Edge hand the page a one-time install prompt; Safari on iOS has
// none (the person adds the app from the Share sheet), so it gets a hint.
type InstallEvent = Event & {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

const SNOOZE_KEY = "install-prompt-snoozed-at";
const SNOOZE_MS = 7 * 24 * 60 * 60 * 1000;

function snoozed() {
  try {
    const at = Number(localStorage.getItem(SNOOZE_KEY));
    return at > 0 && Date.now() - at < SNOOZE_MS;
  } catch {
    return false;
  }
}

function installed() {
  return matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

function iosSafari() {
  const ua = navigator.userAgent;
  const ios = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  return ios && /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua);
}

// Mounted once in the root layout, so it hears the browser's install event on
// every page, the login page included. Offers installing until the app is
// installed or the person says "Nanti" (asked again after a week).
export function InstallPrompt() {
  const [mode, setMode] = useState<"prompt" | "ios" | null>(null);
  const [busy, setBusy] = useState(false);
  const deferred = useRef<InstallEvent | null>(null);

  useEffect(() => {
    if (installed() || snoozed()) return;
    // Web Install API where a browser has it; otherwise the install event below.
    const webInstall = typeof (Navigator.prototype as { install?: unknown }).install === "function";

    const onPrompt = (event: Event) => {
      event.preventDefault(); // keep the browser's own mini-bar away; ours is the prompt
      deferred.current = event as InstallEvent;
      setMode("prompt");
    };
    const onInstalled = () => {
      deferred.current = null;
      setMode(null);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    const timer = setTimeout(() => {
      if (webInstall) setMode("prompt");
      else if (iosSafari()) setMode("ios");
    }, 0);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  function snooze() {
    try {
      localStorage.setItem(SNOOZE_KEY, String(Date.now()));
    } catch {
      // Private mode: it just asks again next time.
    }
    setMode(null);
  }

  async function install() {
    setBusy(true);
    try {
      const nav = navigator as Navigator & { install?: () => Promise<unknown> };
      if (deferred.current) {
        // Single use: drop it before waiting for the answer.
        const event = deferred.current;
        deferred.current = null;
        await event.prompt();
        const { outcome } = await event.userChoice;
        if (outcome === "accepted") setMode(null);
        else snooze();
      } else if (nav.install) {
        await nav.install();
        setMode(null);
      }
    } catch {
      // Cancelled or refused: the banner stays so it can be tried again.
    } finally {
      setBusy(false);
    }
  }

  if (!mode) return null;
  return (
    <div
      role="region"
      aria-label="Pasang aplikasi"
      className="fixed inset-x-0 bottom-0 z-40 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:inset-x-auto sm:bottom-4 sm:right-4 sm:max-w-sm sm:p-0 print:hidden"
    >
      <div className={`${cardClass} flex items-start gap-3 p-4 shadow-xl`}>
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/12 text-primary">
          <DownloadIcon className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold tracking-tight">Pasang Stock RSBB</p>
          <p className="mt-0.5 text-sm text-muted">
            {mode === "ios"
              ? "Ketuk tombol Bagikan di Safari, lalu pilih Tambahkan ke Layar Utama."
              : "Buka langsung dari layar utama, tanpa membuka browser."}
          </p>
          <div className="mt-3 flex gap-2">
            {mode === "prompt" && (
              <button type="button" onClick={install} disabled={busy} className={`${primaryButtonClass} h-10`}>
                {busy && <SpinnerIcon className="size-4" />}
                Pasang
              </button>
            )}
            <button type="button" onClick={snooze} className={`${secondaryButtonClass} h-10 px-4 text-sm`}>
              {mode === "ios" ? "Mengerti" : "Nanti"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
