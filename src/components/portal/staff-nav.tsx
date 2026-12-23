"use client";

import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import type { Role } from "@/lib/auth/roles";
import { REGISTRATION_PATH, TRAINING_PATHS } from "@/lib/permissions/admin-access";

type Item = { href: string; label: string; exact?: boolean; also?: string[] };

// One side menu per role and nothing else on top of it. Each section opens its own page, whose
// in-page tabs (training, registration) carry the sub-pages, so no page is listed twice.
const UNDER_COURSES = ["/admin/groups", "/admin/questions", "/admin/exams", "/admin/certificates", "/admin/ratings"];
const ADMIN_ITEMS: Item[] = [
  { href: "/admin", label: "overview", exact: true },
  { href: "/admin/users", label: "users", also: ["/admin/trainers"] },
  { href: "/admin/courses", label: "courses", also: UNDER_COURSES },
  { href: "/admin/sessions", label: "training", also: TRAINING_PATHS },
  { href: REGISTRATION_PATH, label: "registration" },
  { href: "/admin/permissions", label: "permissions" },
  { href: "/account", label: "account" },
];
const TRAINER_ITEMS: Item[] = [
  { href: "/admin", label: "overview", exact: true },
  { href: "/admin/sessions", label: "training", also: TRAINING_PATHS },
  { href: "/admin/questions", label: "questions" },
  { href: "/admin/tutor", label: "tutor" },
  { href: "/admin/permissions", label: "permissions" },
  { href: "/account", label: "account" },
];
const REGISTRAR_ITEMS: Item[] = [
  { href: REGISTRATION_PATH, label: "registration" },
  { href: "/account", label: "account" },
];

export function staffRoleLabel(roles: readonly Role[]): "admin" | "trainer" | "registrar" {
  if (roles.includes("admin")) return "admin";
  if (roles.includes("trainer")) return "trainer";
  return "registrar";
}

export function StaffNav({ roles }: { roles: Role[] }) {
  const t = useTranslations("Portal.staff");
  const pathname = usePathname().replace(/(.)\/$/, "$1");
  const kind = staffRoleLabel(roles);
  const items = kind === "admin" ? ADMIN_ITEMS : kind === "trainer" ? TRAINER_ITEMS : REGISTRAR_ITEMS;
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
