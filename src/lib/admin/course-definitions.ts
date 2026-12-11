/**
 * Course definitions ("التعريف بالدورات").
 *
 * The admin course form no longer takes a free-typed title or slug: the admin
 * picks one of these definitions, and its titles, slug, display order,
 * objectives and requirements fill the course. Audience and description stay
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

type DefinedText = Record<(typeof DEFINED_TEXT_FIELDS)[number], string | null>;
type CourseIdentity = { slug: string; title_ar: string; title_en: string; sort_order: number };

/**
 * Applies a definition to a parsed course before it is saved.
 * - New course: the slug must name a definition; titles, objectives and
 *   requirements come from it, whatever the form posted.
 * - Existing course: titles, slug and display order follow the definition when one is picked;
 *   a course whose slug has no definition keeps its own title and slug.
 *   Objectives and requirements are whatever the form carried (the current
 *   values, unless the admin chose to take the definition's), so an edit never
 *   overwrites them silently.
 * Returns null when a new course names no definition.
 */
export function applyCourseDefinition<T extends CourseIdentity & DefinedText>(
  data: T,
  isNew: boolean,
): T | null {
  const def = findCourseDefinition(data.slug);
  if (!def) return isNew ? null : data;
  const out: T = { ...data, title_ar: def.title_ar, title_en: def.title_en, sort_order: def.sort_order };
  if (isNew) {
    for (const k of DEFINED_TEXT_FIELDS) out[k] = def[k] || null;
  }
  return out;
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
