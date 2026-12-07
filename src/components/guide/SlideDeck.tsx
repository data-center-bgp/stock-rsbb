"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Slide } from "@/lib/guide";
import type { GuideImage } from "@/lib/guide-content";
import { GUIDE_URL } from "@/lib/guide-url";
import { ChevronLeftIcon, ChevronRightIcon, MaximizeIcon } from "@/components/icons";

// The stage is a fixed light 16:9 canvas: every size is a share of its width
// (cqw), so a slide looks the same in a card and in full screen.

const TEAL = "#0f6b73";
const INK = "#14272b";
const MUTED = "#5b6b6e";

function Bullets({ items }: { items: string[] }) {
  return (
    <ul className="flex flex-col gap-[1.6cqw]">
      {items.map((b) => (
        <li key={b} className="flex gap-[1.4cqw] text-[2.5cqw] leading-[1.3]" style={{ color: INK }}>
          <span className="mt-[1.1cqw] size-[1cqw] shrink-0 rounded-full" style={{ background: TEAL }} />
          <span>{b}</span>
        </li>
      ))}
    </ul>
  );
}

function Shot({ img, className }: { img: GuideImage; className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={img.src}
      width={img.w}
      height={img.h}
      alt=""
      draggable={false}
      className={`rounded-[0.8cqw] border border-[#d9e3e4] object-contain object-top shadow-[0_1cqw_3cqw_-1.5cqw_rgb(20_39_43/0.35)] ${className ?? ""}`}
    />
  );
}

function SlideView({ slide }: { slide: Slide }) {
  switch (slide.kind) {
    case "title":
      return (
        <div className="flex h-full flex-col justify-center px-[7cqw]">
          <div className="mb-[3cqw] h-[1cqw] w-[10cqw] rounded-full" style={{ background: TEAL }} />
          <p className="text-[1.8cqw] font-semibold uppercase tracking-[0.14em]" style={{ color: TEAL }}>
            Rumah Sakit Balikpapan Baru
          </p>
          <h2 className="mt-[1.5cqw] text-[7.5cqw] font-bold leading-[1.02] tracking-tight" style={{ color: INK }}>
            Stock RSBB
          </h2>
          <p className="mt-[1.5cqw] text-[3.4cqw] font-semibold" style={{ color: TEAL }}>
            Panduan untuk {slide.role.label}
          </p>
          <p className="mt-[2cqw] max-w-[60cqw] text-[2.3cqw] leading-[1.35]" style={{ color: MUTED }}>
            {slide.role.summary}
          </p>
          <p className="mt-[4cqw] text-[1.8cqw] font-semibold" style={{ color: TEAL }}>
            {GUIDE_URL}
          </p>
        </div>
      );
    case "menus":
      return (
        <div className="flex h-full flex-col px-[6cqw] py-[5cqw]">
          <h2 className="text-[4.2cqw] font-bold tracking-tight" style={{ color: INK }}>
            Menu untuk {slide.role.label}
          </h2>
          <p className="mt-[1cqw] text-[2.2cqw]" style={{ color: MUTED }}>
            Di komputer, menu ada di sisi kiri. Di HP, buka layar Input Data.
          </p>
          <ul className="mt-[3.5cqw] grid grid-cols-3 gap-[1.6cqw]">
            {slide.role.menus.map((m) => (
              <li key={m} className="rounded-[1cqw] border border-[#d9e3e4] bg-[#f2f6f6] px-[2cqw] py-[1.8cqw] text-[2.3cqw] font-semibold" style={{ color: INK }}>
                {m}
              </li>
            ))}
          </ul>
        </div>
      );
    case "section": {
      const shots = slide.layout === "phones" ? slide.images.slice(0, 3) : slide.images.slice(0, 1);
      return (
        <div className="flex h-full flex-col px-[6cqw] py-[4.5cqw]">
          <span className="w-fit rounded-full bg-[#e3f0f0] px-[1.6cqw] py-[0.4cqw] text-[1.5cqw] font-semibold" style={{ color: "#0a4e55" }}>
            {slide.who}
          </span>
          <h2 className="mt-[1.2cqw] text-[4.2cqw] font-bold leading-[1.1] tracking-tight" style={{ color: INK }}>
            {slide.title}
          </h2>
          {slide.layout === "table" && slide.table ? (
            <dl className="mt-[3cqw] divide-y divide-[#d9e3e4] overflow-hidden rounded-[1cqw] border border-[#d9e3e4]">
              {slide.table.map(([a, b]) => (
                <div key={a} className="grid grid-cols-[14cqw_1fr] gap-[2cqw] px-[2cqw] py-[1.5cqw] text-[2cqw] leading-[1.3]">
                  <dt className="font-bold" style={{ color: TEAL }}>
                    {a}
                  </dt>
                  <dd style={{ color: INK }}>{b}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <div className="mt-[3cqw] flex min-h-0 flex-1 gap-[3.5cqw]">
              <div className={shots.length ? "w-[36cqw] shrink-0" : "flex-1"}>
                <Bullets items={slide.bullets} />
              </div>
              {shots.length > 0 && (
                <div className={`flex min-h-0 min-w-0 flex-1 items-start ${slide.layout === "phones" ? "justify-center gap-[2cqw]" : ""}`}>
                  {shots.map((img) => (
                    <Shot key={img.src} img={img} className={slide.layout === "phones" ? "max-h-full w-auto min-w-0 max-w-[16cqw]" : "max-h-full w-full"} />
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      );
    }
    case "workflow":
    case "faq":
      return (
        <div className="flex h-full flex-col px-[6cqw] py-[4.5cqw]">
          <h2 className="text-[4.2cqw] font-bold tracking-tight" style={{ color: INK }}>
            {slide.title}
          </h2>
          <dl className="mt-[3cqw] divide-y divide-[#d9e3e4]">
            {slide.rows.map(([a, b]) => (
              <div key={a} className={`grid gap-[2cqw] py-[1.4cqw] text-[2cqw] leading-[1.3] ${slide.kind === "workflow" ? "grid-cols-[16cqw_1fr]" : "grid-cols-[34cqw_1fr]"}`}>
                <dt className="font-bold" style={{ color: slide.kind === "workflow" ? TEAL : INK }}>
                  {a}
                </dt>
                <dd style={{ color: MUTED }}>{b}</dd>
              </div>
            ))}
          </dl>
        </div>
      );
    case "end":
      return (
        <div className="flex h-full flex-col items-center justify-center px-[7cqw] text-center">
          <div className="mb-[3cqw] h-[1cqw] w-[10cqw] rounded-full" style={{ background: TEAL }} />
          <h2 className="text-[6cqw] font-bold tracking-tight" style={{ color: INK }}>
            Terima kasih
          </h2>
          <p className="mt-[2cqw] text-[2.4cqw]" style={{ color: MUTED }}>
            Panduan lengkap ada di menu Panduan.
          </p>
          <p className="mt-[3cqw] text-[2cqw] font-semibold" style={{ color: TEAL }}>
            {GUIDE_URL}
          </p>
        </div>
      );
  }
}

export function SlideDeck({ slides }: { slides: Slide[] }) {
  const [index, setIndex] = useState(0);
  const [full, setFull] = useState(false);
  const shell = useRef<HTMLDivElement>(null);
  const touchX = useRef<number | null>(null);
  const last = slides.length - 1;

  const go = useCallback((to: number) => setIndex(Math.min(Math.max(to, 0), last)), [last]);

  const toggleFull = useCallback(() => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void shell.current?.requestFullscreen?.();
  }, []);

  useEffect(() => {
    const onChange = () => setFull(document.fullscreenElement === shell.current);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName))) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (["ArrowRight", "ArrowDown", "PageDown", " "].includes(e.key)) setIndex((i) => Math.min(i + 1, last));
      else if (["ArrowLeft", "ArrowUp", "PageUp"].includes(e.key)) setIndex((i) => Math.max(i - 1, 0));
      else if (e.key === "Home") setIndex(0);
      else if (e.key === "End") setIndex(last);
      else if (e.key === "f" || e.key === "F") toggleFull();
      else return;
      e.preventDefault();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [last, toggleFull]);

  const slide = slides[index];

  return (
    <div ref={shell} className={`flex flex-col items-center gap-3 ${full ? "justify-center bg-neutral-950 p-3" : ""}`}>
      <div
        className="aspect-video overflow-hidden rounded-2xl border border-border bg-white shadow-[0_20px_50px_-30px_rgb(0_0_0/0.4)]"
        style={{
          containerType: "inline-size",
          width: full ? "min(100%, max(20rem, calc((100dvh - 4.5rem) * 16 / 9)))" : "min(100%, max(20rem, calc((100dvh - 14rem) * 16 / 9)))",
        }}
        onTouchStart={(e) => {
          touchX.current = e.touches[0].clientX;
        }}
        onTouchEnd={(e) => {
          if (touchX.current === null) return;
          const dx = e.changedTouches[0].clientX - touchX.current;
          touchX.current = null;
          if (Math.abs(dx) > 50) go(index + (dx < 0 ? 1 : -1));
        }}
        aria-live="polite"
      >
        <SlideView slide={slide} />
      </div>

      <div className={`flex w-full max-w-[60rem] items-center justify-between gap-3 ${full ? "text-white" : ""}`}>
        <button
          type="button"
          onClick={() => go(index - 1)}
          disabled={index === 0}
          className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-border bg-surface px-3 text-sm font-medium text-foreground transition-colors hover:bg-surface-muted disabled:opacity-40"
        >
          <ChevronLeftIcon className="size-4" />
          Sebelumnya
        </button>
        <div className="flex min-w-0 flex-1 flex-col items-center gap-1.5">
          <span className={`text-sm tabular-nums ${full ? "text-white/80" : "text-muted"}`}>
            {index + 1} / {slides.length}
          </span>
          <div className="flex w-full max-w-sm gap-1" role="presentation">
            {slides.map((_, i) => (
              <button
                key={i}
                type="button"
                aria-label={`Slide ${i + 1}`}
                aria-current={i === index ? "true" : undefined}
                onClick={() => go(i)}
                className={`h-1.5 flex-1 rounded-full transition-colors ${i === index ? "bg-primary" : i < index ? "bg-primary/40" : "bg-border"}`}
              />
            ))}
          </div>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={toggleFull}
            title="Layar penuh (F)"
            className="grid size-10 place-items-center rounded-xl border border-border bg-surface text-foreground transition-colors hover:bg-surface-muted"
          >
            <MaximizeIcon className="size-4" />
            <span className="sr-only">Layar penuh</span>
          </button>
          <button
            type="button"
            onClick={() => go(index + 1)}
            disabled={index === last}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-primary bg-primary px-3 text-sm font-medium text-primary-foreground transition-[filter] hover:brightness-110 disabled:opacity-40"
          >
            Berikutnya
            <ChevronRightIcon className="size-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
