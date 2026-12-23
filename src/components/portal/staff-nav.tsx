"use client";

import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import type { Role } from "@/lib/auth/roles";

type Item = { href: string; label: string; exact?: boolean };

// Side menus from the design board. The system administrator is the trainer with every permission:
// users, courses, progress, trainees, collection summary and payments, then the pages that already existed.
const ADMIN_ITEMS: Item[] = [
  { href: "/admin", label: "overview", exact: true },
  { href: "/admin/users", label: "users" },
  { href: "/admin/courses", label: "courses" },
  { href: "/admin/progress", label: "progress" },
  { href: "/admin/registration/trainees", label: "trainees" },
  { href: "/admin/registration", label: "collection", exact: true },
  { href: "/admin/registration/payments", label: "payments" },
  { href: "/admin/sessions", label: "training" },
  { href: "/admin/permissions", label: "permissions" },
  { href: "/account", label: "account" },
];
const TRAINER_ITEMS: Item[] = [
  { href: "/admin", label: "overview", exact: true },
  { href: "/admin/sessions", label: "training" },
  { href: "/admin/progress", label: "progress" },
  { href: "/admin/questions", label: "questions" },
  { href: "/admin/tutor", label: "tutor" },
  { href: "/admin/permissions", label: "permissions" },
  { href: "/account", label: "account" },
];
const REGISTRAR_ITEMS: Item[] = [
  { href: "/admin/registration", label: "collection", exact: true },
  { href: "/admin/registration/trainees", label: "trainees" },
  { href: "/admin/registration/payments", label: "recordPayment" },
  { href: "/admin/registration/receipts", label: "paymentsLog" },
  { href: "/admin/registration/installments", label: "installments" },
  { href: "/admin/registration/enrollments", label: "enrollments" },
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
        // The most specific matching item wins (/admin/registration/trainees beats /admin/registration).
        const active = item.exact
          ? pathname === item.href
          : within(item.href) &&
            !items.some((o) => o.href.length > item.href.length && o.href !== item.href && within(o.href));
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
