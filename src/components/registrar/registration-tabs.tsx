"use client";

import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";

// The officer's sections: dashboard, requests, trainees, enrollments, courses & groups,
// payments and receipts.
const TABS = [
  { href: "/admin/registration", label: "overview" },
  { href: "/admin/registration/requests", label: "requests" },
  { href: "/admin/registration/trainees", label: "trainees" },
  { href: "/admin/registration/enrollments", label: "enrollments" },
  { href: "/admin/registration/groups", label: "groups" },
  { href: "/admin/registration/payments", label: "payments" },
  { href: "/admin/registration/receipts", label: "receipts" },
] as const;

/** Sub-tabs of the admin dashboard's registration & payments section. */
export function RegistrationTabs() {
  const t = useTranslations("Registrar.nav");
  const pathname = usePathname().replace(/(.)\/$/, "$1");
  return (
    <nav
      aria-label={t("label")}
      className="flex w-fit flex-wrap gap-1 rounded-xl border border-line bg-white p-1 print:hidden"
    >
      {TABS.map((tab) => {
        const on =
          tab.href === "/admin/registration"
            ? pathname === tab.href
            : pathname === tab.href || pathname.startsWith(`${tab.href}/`);
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={on ? "page" : undefined}
            className={`rounded-lg px-4 py-2 text-sm font-semibold no-underline ${
              on ? "bg-brand text-white hover:text-white" : "text-brand hover:bg-brand-light"
            }`}
          >
            {t(tab.label)}
          </Link>
        );
      })}
    </nav>
  );
}
