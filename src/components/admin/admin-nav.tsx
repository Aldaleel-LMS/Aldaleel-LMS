"use client";

import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";

const ITEMS = [
  { href: "/admin", label: "overview" },
  { href: "/admin/pathways", label: "pathways" },
  { href: "/admin/trainers", label: "trainers" },
  { href: "/admin/programs", label: "programs" },
  { href: "/admin/courses", label: "courses" },
  { href: "/admin/organizations", label: "organizations" },
  { href: "/admin/users", label: "users" },
  { href: "/admin/categories", label: "categories" },
  { href: "/admin/certifications", label: "certifications" },
  { href: "/admin/articles", label: "articles" },
  { href: "/admin/requests", label: "requests" },
  { href: "/admin/ai-tutor", label: "aiTutor" },
  { href: "/admin/settings", label: "settings" },
  { href: "/admin/audit", label: "audit" },
] as const;

/* These lists now live as tabs inside each course; their own pages stay reachable (all courses). */
const UNDER_COURSES = [
  "/admin/groups",
  "/admin/payments",
  "/admin/questions",
  "/admin/exams",
  "/admin/certificates",
  "/admin/ratings",
];
const within = (pathname: string, href: string) => pathname === href || pathname.startsWith(`${href}/`);

export function AdminNav() {
  const t = useTranslations("Admin");
  const pathname = usePathname();
  return (
    <nav aria-label={t("nav")} className="-mx-1 flex gap-1 overflow-x-auto border-b border-line pb-px">
      {ITEMS.map((item) => {
        const active =
          item.href === "/admin"
            ? pathname === "/admin"
            : within(pathname, item.href) ||
              (item.href === "/admin/courses" && UNDER_COURSES.some((h) => within(pathname, h)));
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={`whitespace-nowrap border-b-2 px-3 py-2.5 text-sm no-underline ${
              active
                ? "border-brand font-semibold text-brand"
                : "border-transparent text-muted hover:text-brand"
            }`}
          >
            {t(item.label)}
          </Link>
        );
      })}
    </nav>
  );
}
