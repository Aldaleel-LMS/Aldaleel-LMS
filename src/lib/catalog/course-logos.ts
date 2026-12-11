import { publicEnv } from "@/lib/env";

/**
 * Course logos.
 *
 * The admin uploads each course's logo in the course form (Admin > Courses >
 * the course). It is stored in the public "course-logos" bucket and its path
 * in courses.logo_path. The owner wants the official mark for each course
 * (e.g. the PMI certification logo from the ATP brand kit) and official
 * representation wherever it exists, so nothing is drawn in its place: until a
 * logo is uploaded, a neutral tile with the company's own mark is shown.
 */
export const COURSE_LOGO_BUCKET = "course-logos";
/** Upload limits; the bucket enforces the same ones. */
export const COURSE_LOGO_MAX_BYTES = 512 * 1024;
export const COURSE_LOGO_TYPES = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" } as const;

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
