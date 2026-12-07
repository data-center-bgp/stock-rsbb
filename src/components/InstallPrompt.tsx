"use client";

import { useEffect, useRef, useState } from "react";
import { LogoMark } from "@/components/Logo";
import { DownloadIcon, SpinnerIcon } from "@/components/icons";
import { cardClass, primaryButtonClass, secondaryButtonClass } from "@/components/ui";

// Chrome and Edge hand the page a one-time install prompt; Safari on iOS has
// none (the person adds the app from the Share sheet).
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
  return (
    ["standalone", "fullscreen", "minimal-ui"].some((m) => matchMedia(`(display-mode: ${m})`).matches) ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

type Browser = "ios-safari" | "ios-other" | "in-app" | "other";

function browserKind(): Browser {
  const ua = navigator.userAgent;
  const ios = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  // Facebook, Instagram, WhatsApp, Line, WeChat and Android WebViews can't install anything.
  if (/FBAN|FBAV|Instagram|Line\/|MicroMessenger|WhatsApp|; wv\)/.test(ua)) return "in-app";
  if (ios) return /CriOS|FxiOS|EdgiOS|OPiOS/.test(ua) || !/Safari/.test(ua) ? "ios-other" : "ios-safari";
  return "other";
}

/** The page content the gate covers: everything in <body> except the gate and scripts. */
function behind() {
  return [...document.body.children].filter((el) => el.id !== "install-gate" && el.tagName !== "SCRIPT");
}

const STEPS = [
  "Ketuk tombol Bagikan (kotak dengan panah ke atas) di Safari.",
  "Pilih Tambahkan ke Layar Utama, lalu Tambah.",
  "Tutup halaman ini dan buka Stock RSBB dari layar utama.",
];

// Mounted once in the root layout, so it hears the browser's install event on
// every page, the login page included.
//
// On a phone or tablet that hasn't installed the app it is a full-screen gate
// ("Pasang aplikasi dulu"): the layout's inline script marks <html> with
// data-install-gate before first paint, and globals.css shows #install-gate
// for it, so the page behind never flashes. Elsewhere (a computer) it is a
// small banner that can be dismissed for a week.
export function InstallPrompt() {
  const [gate, setGate] = useState(false);
  const [banner, setBanner] = useState(false);
  const [done, setDone] = useState(false);
  const [browser, setBrowser] = useState<Browser>("other");
  const [busy, setBusy] = useState(false);
  const [help, setHelp] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const deferred = useRef<InstallEvent | null>(null);

  useEffect(() => {
    if (installed()) return;
    const onPrompt = (event: Event) => {
      event.preventDefault(); // keep the browser's own mini-bar away; ours is the prompt
      deferred.current = event as InstallEvent;
      if (!document.documentElement.hasAttribute("data-install-gate") && !snoozed()) setBanner(true);
    };
    const onInstalled = () => {
      deferred.current = null;
        setBanner(false);
      setDone(true);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    const timer = setTimeout(() => {
      setBrowser(browserKind());
      const gated = document.documentElement.hasAttribute("data-install-gate");
      setGate(gated);
      // The page behind the gate can't be reached from the keyboard or a screen reader.
      if (gated) behind().forEach((el) => el.setAttribute("inert", ""));
    }, 0);
    return () => {
      clearTimeout(timer);
      behind().forEach((el) => el.removeAttribute("inert"));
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
    setBanner(false);
  }

  // One button for every phone. Chrome and Edge install straight away. Safari
  // on iPhone has no install call, so the button opens the share sheet (which
  // holds "Tambahkan ke Layar Utama") and the steps stay visible under it.
  async function install() {
    const event = deferred.current;
    setNote(null);
    if (event) {
      setBusy(true);
      try {
        // Single use: drop it before waiting for the answer.
        deferred.current = null;
            await event.prompt();
        const { outcome } = await event.userChoice;
        if (outcome === "accepted") {
          setDone(true);
          setBanner(false);
        } else if (gate) {
          // Chrome only offers the prompt again after a while: fall back to its menu.
          setHelp(true);
        } else snooze();
      } catch {
        // Cancelled or refused.
      } finally {
        setBusy(false);
      }
      return;
    }

    const nav = navigator as Navigator & { install?: () => Promise<unknown> };
    if (typeof nav.install === "function") {
      setBusy(true);
      try {
        await nav.install();
        setDone(true);
        return;
      } catch {
        // Not allowed here: show the manual steps below.
      } finally {
        setBusy(false);
      }
    }

    setHelp(true);
    const url = location.origin;
    if (browser === "ios-safari" || browser === "ios-other") {
      try {
        if (navigator.share) {
          await navigator.share({ title: "Stock RSBB", url });
        } else if (browser === "ios-other") {
          await navigator.clipboard.writeText(url);
          setNote("Tautan disalin. Tempel di Safari.");
        }
      } catch {
        // The share sheet was closed.
      }
    }
  }

  const installButton = (
    <button type="button" onClick={install} disabled={busy} className={`${primaryButtonClass} h-12 w-full`}>
      {busy ? <SpinnerIcon className="size-4" /> : <DownloadIcon className="size-4" />}
      Pasang Stock RSBB
    </button>
  );

  return (
    <>
      {/* Phones and tablets that haven't installed the app. Hidden unless the
          inline script marked <html data-install-gate> (see globals.css). */}
      <div
        id="install-gate"
        role="dialog"
        aria-modal="true"
        aria-labelledby="install-gate-title"
        className="fixed inset-0 z-50 flex-col items-center overflow-y-auto bg-background px-5 py-10 print:hidden"
      >
        <div className="my-auto flex w-full max-w-sm flex-col items-center gap-5 text-center">
          <LogoMark className="h-12" height={48} />
          <div>
            <h1 id="install-gate-title" className="text-xl font-semibold tracking-tight">
              {done ? "Stock RSBB sudah terpasang" : "Pasang aplikasi dulu"}
            </h1>
            <p className="mt-2 text-sm text-muted">
              {done
                ? "Tutup halaman ini, lalu buka Stock RSBB dari layar utama HP Anda."
                : "Di HP, Stock RSBB dipakai sebagai aplikasi. Pasang dulu supaya scan label dan pencatatan berjalan lancar."}
            </p>
          </div>

          {!done && gate && (
            <div className={`${cardClass} flex w-full flex-col gap-4 p-4 text-left`}>
              {installButton}
              {note && (
                <p role="status" className="text-center text-sm text-muted">
                  {note}
                </p>
              )}
              {browser === "ios-safari" ? (
                <ol className="flex flex-col gap-2.5 text-sm">
                  {STEPS.map((step, i) => (
                    <li key={step} className="flex gap-3">
                      <span className="grid size-6 shrink-0 place-items-center rounded-full bg-primary/12 text-xs font-semibold text-primary">
                        {i + 1}
                      </span>
                      {step}
                    </li>
                  ))}
                </ol>
              ) : help && browser === "ios-other" ? (
                <p className="text-sm">
                  Buka tautan ini di <strong>Safari</strong>, lalu pasang lewat tombol Bagikan &gt; Tambahkan ke Layar Utama.
                </p>
              ) : help && browser === "in-app" ? (
                <p className="text-sm">
                  Halaman ini terbuka di dalam aplikasi lain. Buka tautannya di <strong>Chrome</strong> (Android) atau{" "}
                  <strong>Safari</strong> (iPhone), lalu pasang dari sana.
                </p>
              ) : help && browser === "other" ? (
                <p className="text-sm">
                  Buka menu browser (tiga titik di pojok), lalu pilih <strong>Instal aplikasi</strong> atau{" "}
                  <strong>Tambahkan ke layar utama</strong>. Gunakan Chrome jika pilihan itu tidak ada.
                </p>
              ) : null}
            </div>
          )}
        </div>
      </div>

      {/* Computers: an optional banner. */}
      {banner && !gate && (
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
              <p className="mt-0.5 text-sm text-muted">Buka langsung dari layar utama, tanpa membuka browser.</p>
              <div className="mt-3 flex gap-2">
                <button type="button" onClick={install} disabled={busy} className={`${primaryButtonClass} h-10`}>
                  {busy && <SpinnerIcon className="size-4" />}
                  Pasang
                </button>
                <button type="button" onClick={snooze} className={`${secondaryButtonClass} h-10 px-4 text-sm`}>
                  Nanti
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
