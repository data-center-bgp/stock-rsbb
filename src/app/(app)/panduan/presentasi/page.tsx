import type { Metadata } from "next";
import Link from "next/link";
import { getSession } from "@/lib/session";
import { buildSlides, resolveGuideRole, roleInfo } from "@/lib/guide";
import { GUIDE_ROLES } from "@/lib/guide-content";
import { PageHeader, secondaryButtonClass } from "@/components/ui";
import { BookOpenIcon } from "@/components/icons";
import { SlideDeck } from "@/components/guide/SlideDeck";

export const metadata: Metadata = { title: "Presentasi — Stock RSBB" };

export default async function PresentasiPage({ searchParams }: { searchParams: Promise<{ peran?: string }> }) {
  const { peran } = await searchParams;
  const { profile } = await getSession();
  const role = resolveGuideRole(profile, peran);
  const info = roleInfo(role);
  const isMaster = profile?.role === "master";

  return (
    <div className="mx-auto w-full max-w-6xl">
      <PageHeader
        title="Presentasi"
        description={`Slide untuk ${info.label}. Geser dengan tombol panah, atau tekan F untuk layar penuh.`}
        actions={
          <Link href={`/panduan${isMaster ? `?peran=${role}` : ""}`} className={`${secondaryButtonClass} h-10 px-3.5 text-sm`}>
            <BookOpenIcon className="size-4" />
            Buka panduan
          </Link>
        }
      />

      {isMaster && (
        <div className="mb-5 flex flex-wrap gap-2">
          {GUIDE_ROLES.map((r) => (
            <Link
              key={r.id}
              href={`/panduan/presentasi?peran=${r.id}`}
              aria-current={r.id === role ? "page" : undefined}
              className={`rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors ${
                r.id === role ? "border-primary bg-primary text-primary-foreground" : "border-border bg-surface text-muted hover:bg-surface-muted hover:text-foreground"
              }`}
            >
              {r.label}
            </Link>
          ))}
        </div>
      )}

      <p className="mb-3 text-sm text-muted sm:hidden">Di HP, putar layar ke samping agar slide lebih besar.</p>
      <SlideDeck key={role} slides={buildSlides(role)} />
    </div>
  );
}
