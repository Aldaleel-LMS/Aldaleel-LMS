import { publicEnv } from "@/lib/env";

/**
 * Course logos.
 *
 * The admin uploads each course's logo in the course form (Admin > Courses >
 * the course). It is stored in the public "course-logos" bucket and its path
 * in courses.logo_path. Until a logo is uploaded, the course shows a text badge
 * (its short code) in one of the brand colours. No official or trademarked
 * artwork is bundled: only images the owner uploads are shown.
 */
export type CourseBadge = {
  /** Short code shown on the badge. */
  mark: string;
  /** Badge colours (brand palette). */
  tone: "brand" | "teal" | "gold" | "brand-2" | "deep";
};

export const COURSE_LOGO_BUCKET = "course-logos";
/** Upload limits; the bucket enforces the same ones. */
export const COURSE_LOGO_MAX_BYTES = 512 * 1024;
export const COURSE_LOGO_TYPES = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" } as const;

const BADGES: Record<string, CourseBadge> = {
  "pmp-preparation": { mark: "PMP", tone: "brand" },
  "pmi-rmp-preparation": { mark: "RMP", tone: "teal" },
  "pmi-acp-preparation": { mark: "ACP", tone: "gold" },
  "capm-preparation": { mark: "CAPM", tone: "brand-2" },
  "microsoft-project": { mark: "MSP", tone: "deep" },
};

/** Badge for a course; a course with no entry gets one from its slug's first letters. */
export function courseBadge(slug: string | null | undefined): CourseBadge {
  const known = slug ? BADGES[slug] : undefined;
  if (known) return known;
  const mark = (slug ?? "")
    .split("-")
    .filter(Boolean)
    .slice(0, 3)
    .map((w) => w[0]!.toUpperCase())
    .join("");
  return { mark: mark || "•", tone: "brand" };
}

const PATH = /^[0-9a-f-]{36}\/[A-Za-z0-9._-]{1,80}$/;

/** True for a path the database accepts in courses.logo_path. */
export function isCourseLogoPath(path: string | null | undefined): path is string {
  return typeof path === "string" && PATH.test(path);
}

/** Public URL of an uploaded logo, or null when none is set. */
export function courseLogoUrl(path: string | null | undefined): string | null {
  if (!isCourseLogoPath(path)) return null;
  const base = publicEnv.NEXT_PUBLIC_SUPABASE_URL.replace(/\/$/, "");
  return `${base}/storage/v1/object/public/${COURSE_LOGO_BUCKET}/${path}`;
}

/** Storage path for a new upload of a course's logo (a fresh name, so caches never show the old one). */
export function newCourseLogoPath(courseId: string, mime: string, now = Date.now()): string | null {
  const ext = COURSE_LOGO_TYPES[mime as keyof typeof COURSE_LOGO_TYPES];
  if (!ext) return null;
  const path = `${courseId}/${now}.${ext}`;
  return isCourseLogoPath(path) ? path : null;
}
