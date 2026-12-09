/**
 * Course definitions ("التعريف بالدورات").
 *
 * The admin course form no longer takes a free-typed title or slug: the admin
 * picks one of these definitions, and its titles, slug, certification,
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
  /** professional_certifications.code, or null for a non-certification course. */
  certification_code: string | null;
  objectives_ar: string;
  objectives_en: string;
  prerequisites_ar: string;
  prerequisites_en: string;
};

export const COURSE_DEFINITIONS: readonly CourseDefinition[] = [
  {
    slug: "pmp-preparation",
    title_ar: "التحضير لشهادة إدارة المشاريع الاحترافية PMP",
    title_en: "PMP Exam Preparation",
    certification_code: "PMP",
    objectives_ar: "",
    objectives_en: "",
    prerequisites_ar: "",
    prerequisites_en: "",
  },
  {
    slug: "microsoft-project",
    title_ar: "Microsoft Project",
    title_en: "Microsoft Project",
    certification_code: null,
    objectives_ar: "",
    objectives_en: "",
    prerequisites_ar: "",
    prerequisites_en: "",
  },
  {
    slug: "capm-preparation",
    title_ar: "التحضير لشهادة CAPM",
    title_en: "CAPM Exam Preparation",
    certification_code: "CAPM",
    objectives_ar: "",
    objectives_en: "",
    prerequisites_ar: "",
    prerequisites_en: "",
  },
  {
    slug: "pmi-rmp-preparation",
    title_ar: "التحضير لشهادة PMI-RMP",
    title_en: "PMI-RMP Exam Preparation",
    certification_code: "PMI-RMP",
    objectives_ar: "",
    objectives_en: "",
    prerequisites_ar: "",
    prerequisites_en: "",
  },
  {
    slug: "pmi-acp-preparation",
    title_ar: "التحضير لشهادة PMI-ACP",
    title_en: "PMI-ACP Exam Preparation",
    certification_code: "PMI-ACP",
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
type CourseIdentity = { slug: string; title_ar: string; title_en: string };

/**
 * Applies a definition to a parsed course before it is saved.
 * - New course: the slug must name a definition; titles, objectives and
 *   requirements come from it, whatever the form posted.
 * - Existing course: titles and slug follow the definition when one is picked;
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
  const out: T = { ...data, title_ar: def.title_ar, title_en: def.title_en };
  if (isNew) {
    for (const k of DEFINED_TEXT_FIELDS) out[k] = def[k] || null;
  }
  return out;
}
