import { GUIDE_FAQ, GUIDE_ROLES, GUIDE_SECTIONS, GUIDE_WORKFLOW, type GuideImage, type GuideRole, type GuideRoleInfo } from "@/lib/guide-content";
import { isUnitStaff, type CurrentProfile } from "@/lib/session";


/** The guide role of a signed-in profile. */
export function roleOfProfile(profile: CurrentProfile | null): GuideRole {
  switch (profile?.role) {
    case "master":
      return "master";
    case "manager":
      return "manajer";
    case "finance":
      return "keuangan";
    default:
      return isUnitStaff(profile) ? "staf_unit" : "staf_farmasi";
  }
}

/**
 * Which guide to show. Only a master may look at another role's guide
 * (`?peran=`); everyone else always sees their own.
 */
export function resolveGuideRole(profile: CurrentProfile | null, requested: string | undefined): GuideRole {
  const own = roleOfProfile(profile);
  if (profile?.role === "master" && GUIDE_ROLES.some((r) => r.id === requested)) return requested as GuideRole;
  return own;
}

export function roleInfo(role: GuideRole): GuideRoleInfo {
  return GUIDE_ROLES.find((r) => r.id === role) ?? GUIDE_ROLES[0];
}

export function sectionsFor(role: GuideRole) {
  return GUIDE_SECTIONS.filter((s) => s.roles.includes(role));
}

export function faqFor(role: GuideRole) {
  return GUIDE_FAQ.filter((f) => f.roles.includes(role));
}

export type Slide =
  | { kind: "title"; role: GuideRoleInfo }
  | { kind: "menus"; role: GuideRoleInfo }
  | { kind: "section"; title: string; who: string; bullets: string[]; images: GuideImage[]; layout: "desktop" | "phones" | "table"; table: [string, string][] | null }
  | { kind: "workflow"; title: string; rows: [string, string][] }
  | { kind: "faq"; title: string; rows: [string, string][] }
  | { kind: "end" };

/** The presentation for a role: the same content as the guide, boiled down to slides. */
export function buildSlides(role: GuideRole): Slide[] {
  const info = roleInfo(role);
  const slides: Slide[] = [{ kind: "title", role: info }, { kind: "menus", role: info }];
  for (const s of sectionsFor(role)) {
    slides.push({
      kind: "section",
      title: s.title,
      who: s.who,
      bullets: s.slide,
      images: s.slideImages,
      layout: s.layout,
      table: s.layout === "table" ? s.table : null,
    });
  }
  slides.push({ kind: "workflow", title: "Alur kerja", rows: GUIDE_WORKFLOW[role] });
  slides.push({ kind: "faq", title: "Pertanyaan yang sering muncul", rows: faqFor(role).slice(0, 5).map((f) => [f.q, f.a]) });
  slides.push({ kind: "end" });
  return slides;
}
