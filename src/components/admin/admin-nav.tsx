"use client";

import { useTranslations } from "next-intl";
import { usePathname } from "@/i18n/navigation";
import { PermissionNav } from "@/components/permissions/permission-nav";
import { ADMIN_NAV_MENUS, ADMIN_SECTIONS } from "@/lib/permissions/sections";

const ITEMS = [
  { href: "/admin", label: "overview" },
  { href: "/admin/trainers", label: "trainers" },
  { href: "/admin/courses", label: "courses" },
  { href: "/admin/users", label: "users" },
  { href: "/admin/articles", label: "articles" },
  { href: "/admin/requests", label: "requests" },
  { href: "/admin/ai-tutor", label: "aiTutor" },
  { href: "/admin/settings", label: "settings" },
  { href: "/admin/audit", label: "audit" },
  { href: "/admin/permissions", label: "permissions" },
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
  const items = ITEMS.map((item) => ({
    href: item.href,
    label: t(item.label),
    active:
      item.href === "/admin"
        ? pathname === "/admin"
        : within(pathname, item.href) ||
          (item.href === "/admin/courses" && UNDER_COURSES.some((h) => within(pathname, h))),
  }));
  return (
    <PermissionNav
      items={items}
      ariaLabel={t("nav")}
      scope="admin"
      sections={ADMIN_SECTIONS}
      menus={ADMIN_NAV_MENUS}
      detailsHref="/admin/permissions"
    />
  );
}
