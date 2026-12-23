"use client";

import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import type { Role } from "@/lib/auth/roles";

type Item = { href: string; label: string; exact?: boolean; also?: string[] };

// One side menu per role and nothing else on top of it.
const UNDER_COURSES = ["/admin/groups", "/admin/questions", "/admin/exams", "/admin/certificates", "/admin/ratings"];
const ADMIN_ITEMS: Item[] = [
  { href: "/admin", label: "overview", exact: true },
  { href: "/admin/users", label: "users", also: ["/admin/trainers"] },
  { href: "/admin/courses", label: "courses", also: UNDER_COURSES },
  { href: "/account", label: "account" },
];
const TRAINER_ITEMS: Item[] = [
  { href: "/admin/questions", label: "questions" },
  { href: "/account", label: "account" },
];

export function staffRoleLabel(roles: readonly Role[]): "admin" | "trainer" {
  return roles.includes("admin") ? "admin" : "trainer";
}

export function StaffNav({ roles }: { roles: Role[] }) {
  const t = useTranslations("Portal.staff");
  const pathname = usePathname().replace(/(.)\/$/, "$1");
  const kind = staffRoleLabel(roles);
  const items = kind === "admin" ? ADMIN_ITEMS : TRAINER_ITEMS;
  const within = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
  return (
    <nav aria-label={t("nav")} className="flex gap-1 overflow-x-auto md:flex-col">
      {items.map((item) => {
        const active = item.exact
          ? pathname === item.href
          : [item.href, ...(item.also ?? [])].some(within);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={`whitespace-nowrap rounded-lg px-3 py-2.5 no-underline ${
              active
                ? "bg-brand text-white hover:text-white"
                : "text-[#D5DFE1] hover:bg-white/10 hover:text-white"
            }`}
          >
            {t(item.label)}
          </Link>
        );
      })}
    </nav>
  );
}
