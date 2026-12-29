"use client";

import { usePathname } from "@/i18n/navigation";

const COURSE_PATHS = ["/admin/courses/edit", "/admin/courses/lesson", "/admin/questions", "/admin/exams"];

/** A trainer reaches the content screens of a course and nothing else in the admin panel. */
export function CourseArea({ children, denied }: { children: React.ReactNode; denied: React.ReactNode }) {
  const pathname = usePathname();
  return COURSE_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`)) ? children : denied;
}
