import type { Metadata } from "next";
import Link from "next/link";
import { getSession } from "@/lib/session";
import { GUIDE_ROLES, GUIDE_WORKFLOW, type GuideSection } from "@/lib/guide-content";
import { faqFor, resolveGuideRole, roleInfo, sectionsFor } from "@/lib/guide";
import { PageHeader, cardClass, primaryButtonClass } from "@/components/ui";
import { PresentationIcon } from "@/components/icons";
import { Rich } from "@/components/guide/Rich";
import { PrintGuideButton } from "@/components/guide/PrintGuideButton";

export const metadata: Metadata = { title: "Panduan — Stock RSBB" };

function Figures({ images }: { images: GuideSection["images"] }) {
  const phones = images.filter((i) => i.phone);
  const wide = images.filter((i) => !i.phone);
  return (
    <div className="mt-5 flex flex-col gap-5">
      {wide.map((img) => (
        <figure key={img.src} className="max-w-3xl break-inside-avoid">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={img.src} width={img.w} height={img.h} loading="lazy" alt={img.caption} className="h-auto w-full rounded-xl border border-border" />
          <figcaption className="mt-1.5 text-xs text-muted">{img.caption}</figcaption>
        </figure>
      ))}
      {phones.length > 0 && (
        <div className="flex flex-wrap gap-4">
          {phones.map((img) => (
            <figure key={img.src} className="w-40 break-inside-avoid sm:w-48">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={img.src} width={img.w} height={img.h} loading="lazy" alt={img.caption} className="h-auto w-full rounded-xl border border-border" />
              <figcaption className="mt-1.5 text-xs text-muted">{img.caption}</figcaption>
            </figure>
          ))}
        </div>
      )}
    </div>
  );
}

function Section({ n, s }: { n: number; s: GuideSection }) {
  return (
    <section id={s.id} className={`${cardClass} scroll-mt-20 p-5 sm:p-7 print:break-before-page print:border-0 print:p-0`}>
      <div className="flex items-start gap-3">
        <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-full bg-primary/12 text-sm font-semibold text-primary">{n}</span>
        <div className="min-w-0">
          <h2 className="text-xl font-semibold tracking-tight">{s.title}</h2>
          <span className="mt-1 inline-block rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary">{s.who}</span>
        </div>
      </div>
      <p className="mt-4 text-[15px] leading-relaxed text-muted">{s.intro}</p>

      {s.table && (
        <dl className="mt-4 divide-y divide-border overflow-hidden rounded-xl border border-border">
          {s.table.map(([a, b]) => (
            <div key={a} className="grid gap-1 px-4 py-3 text-sm sm:grid-cols-[9rem_1fr] sm:gap-4">
              <dt className="font-semibold">{a}</dt>
              <dd className="text-muted">{b}</dd>
            </div>
          ))}
        </dl>
      )}

      {s.steps.length > 0 && (
        <ol className="mt-4 flex flex-col gap-3">
          {s.steps.map((step, i) => (
            <li key={i} className="flex gap-3 text-[15px] leading-relaxed text-muted">
              <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">{i + 1}</span>
              <span>
                <Rich text={step} />
              </span>
            </li>
          ))}
        </ol>
      )}

      {s.notes.map((note, i) => (
        <p key={i} className="mt-4 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-sm text-amber-800 dark:text-amber-300">
          <span className="font-semibold">Catatan </span>
          <Rich text={note} />
        </p>
      ))}

      {s.images.length > 0 && <Figures images={s.images} />}
    </section>
  );
}

export default async function PanduanPage({ searchParams }: { searchParams: Promise<{ peran?: string }> }) {
  const { peran } = await searchParams;
  const { profile } = await getSession();
  const role = resolveGuideRole(profile, peran);
  const info = roleInfo(role);
  const sections = sectionsFor(role);
  const faq = faqFor(role);
  const isMaster = profile?.role === "master";
  const presentasi = `/panduan/presentasi${isMaster ? `?peran=${role}` : ""}`;

  return (
    <div className="mx-auto w-full max-w-5xl">
      <PageHeader
        title="Panduan"
        description={`Cara memakai Stock RSBB sebagai ${info.label}.`}
        actions={
          <div className="flex flex-wrap gap-2">
            <Link href={presentasi} className={`${primaryButtonClass} !h-10 px-3.5`}>
              <PresentationIcon className="size-4" />
              Buka presentasi
            </Link>
            <PrintGuideButton />
          </div>
        }
      />

      {isMaster && (
        <div className="mb-6 print:hidden">
          <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted">Lihat panduan untuk peran</p>
          <div className="flex flex-wrap gap-2">
            {GUIDE_ROLES.map((r) => (
              <Link
                key={r.id}
                href={`/panduan?peran=${r.id}`}
                aria-current={r.id === role ? "page" : undefined}
                className={`rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors ${
                  r.id === role ? "border-primary bg-primary text-primary-foreground" : "border-border bg-surface text-muted hover:bg-surface-muted hover:text-foreground"
                }`}
              >
                {r.label}
              </Link>
            ))}
          </div>
        </div>
      )}

      <div className={`${cardClass} mb-6 p-5`}>
        <p className="text-sm font-semibold text-primary">{info.label}</p>
        <p className="mt-1 text-[15px] text-muted">{info.summary}</p>
        <p className="mt-4 text-xs font-medium uppercase tracking-wide text-muted">Menu yang tersedia</p>
        <ul className="mt-2 flex flex-wrap gap-1.5">
          {info.menus.map((m) => (
            <li key={m} className="rounded-lg bg-surface-muted px-2.5 py-1 text-sm">
              {m}
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-muted">
          Di HP, menu ada di layar Input Data; komputer memakai menu di sisi kiri.
          {role !== "master" && " Tangkapan layar diambil dari akun master, jadi menu di sisi kiri pada gambar lebih banyak daripada milik Anda."}
        </p>
      </div>

      <div className="lg:grid lg:grid-cols-[14rem_1fr] lg:gap-8">
        <nav aria-label="Daftar isi" className="mb-6 lg:sticky lg:top-4 lg:mb-0 lg:self-start print:hidden">
          <details className="rounded-2xl border border-border bg-surface lg:!border-0 lg:!bg-transparent" open>
            <summary className="cursor-pointer px-4 py-3 text-sm font-semibold lg:hidden">Daftar isi</summary>
            <p className="hidden px-1 pb-2 text-xs font-medium uppercase tracking-wide text-muted lg:block">Daftar isi</p>
            <ol className="flex flex-col gap-0.5 px-2 pb-3 lg:p-0">
              {sections.map((s, i) => (
                <li key={s.id}>
                  <a href={`#${s.id}`} className="flex gap-2 rounded-lg px-2 py-1.5 text-sm text-muted transition-colors hover:bg-surface-muted hover:text-foreground">
                    <span className="w-5 shrink-0 text-right tabular-nums text-primary">{i + 1}</span>
                    <span>{s.title}</span>
                  </a>
                </li>
              ))}
              <li>
                <a href="#alur" className="flex gap-2 rounded-lg px-2 py-1.5 text-sm text-muted transition-colors hover:bg-surface-muted hover:text-foreground">
                  <span className="w-5 shrink-0 text-right tabular-nums text-primary">{sections.length + 1}</span>
                  <span>Alur kerja dan tanya jawab</span>
                </a>
              </li>
            </ol>
          </details>
        </nav>

        <div className="flex min-w-0 flex-col gap-5">
          {sections.map((s, i) => (
            <Section key={s.id} n={i + 1} s={s} />
          ))}

          <section id="alur" className={`${cardClass} scroll-mt-20 p-5 sm:p-7 print:break-before-page print:border-0 print:p-0`}>
            <h2 className="text-xl font-semibold tracking-tight">Alur kerja dan tanya jawab</h2>
            <p className="mt-2 text-[15px] text-muted">Urutan pemakaian yang disarankan untuk {info.label}, dan jawaban untuk pertanyaan yang sering muncul.</p>
            <dl className="mt-4 divide-y divide-border overflow-hidden rounded-xl border border-border">
              {GUIDE_WORKFLOW[role].map(([a, b]) => (
                <div key={a} className="grid gap-1 px-4 py-3 text-sm sm:grid-cols-[9rem_1fr] sm:gap-4">
                  <dt className="font-semibold text-primary">{a}</dt>
                  <dd className="text-muted">{b}</dd>
                </div>
              ))}
            </dl>
            <h3 className="mt-6 text-base font-semibold">Pertanyaan yang sering muncul</h3>
            <dl className="mt-3 flex flex-col gap-4">
              {faq.map((f) => (
                <div key={f.q}>
                  <dt className="text-sm font-semibold">{f.q}</dt>
                  <dd className="mt-0.5 text-sm text-muted">{f.a}</dd>
                </div>
              ))}
            </dl>
          </section>
        </div>
      </div>
    </div>
  );
}
