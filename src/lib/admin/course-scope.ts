import { uuid } from "@/lib/validation/common";

/** Tabs shown inside an admin course page. "details" is the course form itself. */
export const COURSE_TABS = [
  "details",
  "files",
  "groups",
  "payments",
  "questions",
  "exams",
  "certificates",
  "ratings",
] as const;
export type CourseTab = (typeof COURSE_TABS)[number];

type Search = Record<string, string | string[] | undefined>;

/** The course a list page is scoped to (`?course=<uuid>`), or undefined for the all-courses view. */
export function scopedCourse(sp: Search): string | undefined {
  const v = sp.course;
  return typeof v === "string" && uuid.safeParse(v).success ? v : undefined;
}

/** Where a list page lives: inside the course page when scoped, else its old top-level route. */
export function listHref(
  base: string,
  tab: CourseTab,
  courseId: string | undefined,
  extra?: URLSearchParams,
) {
  const p = new URLSearchParams();
  if (courseId) {
    p.set("id", courseId);
    p.set("tab", tab);
  }
  extra?.forEach((v, k) => p.set(k, v));
  const qs = p.toString();
  const path = courseId ? "/admin/courses/edit" : base;
  return qs ? `${path}?${qs}` : path;
}
