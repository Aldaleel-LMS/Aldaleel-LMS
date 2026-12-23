/**
 * Course definitions ("التعريف بالدورات").
 *
 * The company offers exactly these courses: the admin edits them and cannot add
 * one. A course's titles, slug and display order come from its definition. Audience and description stay
 * free text on the course itself.
 *
 * The list is seeded from the five courses that exist in the database
 * (2026-12-09). No objectives or requirements exist anywhere yet, so those
 * stay empty until the owner supplies the text. Never invent them.
 */
export type CourseDefinition = {
  slug: string;
  title_ar: string;
  title_en: string;
  /** Position in every course list (admin, catalog, home). */
  sort_order: number;
  objectives_ar: string;
  objectives_en: string;
  prerequisites_ar: string;
  prerequisites_en: string;
};

/** In display order: the owner fixed this order and these titles on 2026-12-09. */
export const COURSE_DEFINITIONS: readonly CourseDefinition[] = [
  {
    slug: "pmp-preparation",
    title_ar: "التحضير لشهادة إدارة المشاريع الاحترافية PMP",
    title_en: "PMP Exam Preparation",
    sort_order: 1,
    objectives_ar: "",
    objectives_en: "",
    prerequisites_ar: "",
    prerequisites_en: "",
  },
  {
    slug: "pmi-rmp-preparation",
    title_ar: "التحضير لشهادة إدارة المخاطر PMI-RMP",
    title_en: "PMI-RMP Exam Preparation",
    sort_order: 2,
    objectives_ar: "",
    objectives_en: "",
    prerequisites_ar: "",
    prerequisites_en: "",
  },
  {
    slug: "pmi-acp-preparation",
    title_ar: "التحضير لشهادة الادارة الرشيقة PMI-ACP",
    title_en: "PMI-ACP Exam Preparation",
    sort_order: 3,
    objectives_ar: "",
    objectives_en: "",
    prerequisites_ar: "",
    prerequisites_en: "",
  },
  {
    slug: "capm-preparation",
    title_ar: "التحضير لشهادة CAPM",
    title_en: "CAPM Exam Preparation",
    sort_order: 4,
    objectives_ar: "",
    objectives_en: "",
    prerequisites_ar: "",
    prerequisites_en: "",
  },
  {
    slug: "microsoft-project",
    title_ar: "التخطيط للمشروع بإستخدام Microsoft Project",
    title_en: "Project Planning with Microsoft Project",
    sort_order: 5,
    objectives_ar: "",
    objectives_en: "",
    prerequisites_ar: "",
    prerequisites_en: "",
  },
];

export function findCourseDefinition(slug: string | null | undefined): CourseDefinition | undefined {
  if (!slug) return undefined;
  return COURSE_DEFINITIONS.find((d) => d.slug === slug);
}

/** The four texts a definition fills automatically. */
export const DEFINED_TEXT_FIELDS = [
  "objectives_ar",
  "objectives_en",
  "prerequisites_ar",
  "prerequisites_en",
] as const;

type CourseIdentity = { slug: string; title_ar: string; title_en: string; sort_order: number };

/**
 * Applies a course's definition before it is saved: titles and display order
 * follow it; a course whose slug has no definition keeps its own. Objectives and
 * requirements are whatever the form carried, so an edit never overwrites them
 * silently.
 */
export function applyCourseDefinition<T extends CourseIdentity>(data: T): T {
  const def = findCourseDefinition(data.slug);
  if (!def) return data;
  return { ...data, title_ar: def.title_ar, title_en: def.title_en, sort_order: def.sort_order };
}

/**
 * Puts courses in the owner's order (their definition's position), whatever
 * sort_order the database row still carries; courses with no definition follow,
 * in their own sort_order.
 */
export function orderByDefinitions<T extends { slug: string; sort_order?: number | null }>(courses: T[]): T[] {
  const rank = (c: T) => findCourseDefinition(c.slug)?.sort_order ?? 1000 + (c.sort_order ?? 0);
  return [...courses].sort((a, b) => rank(a) - rank(b));
}
