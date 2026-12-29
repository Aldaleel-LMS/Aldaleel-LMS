"use client";

import { usePathname } from "@/i18n/navigation";

const COURSE_PATHS = ["/admin/courses", "/admin/questions", "/admin/exams"];

/** A trainer reaches the course screens of the admin panel and nothing else in it. */
export function CourseArea({ children, denied }: { children: React.ReactNode; denied: React.ReactNode }) {
  const pathname = usePathname();
  return COURSE_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`)) ? children : denied;
}
