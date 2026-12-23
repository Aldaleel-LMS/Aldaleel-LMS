"use client";

import { useTranslations } from "next-intl";
import { usePathname } from "@/i18n/navigation";
import { SortableNav } from "@/components/ui/sortable-nav";

// The officer's sections: dashboard, requests, trainees, enrollments, courses & groups,
// payments and receipts.
const TABS = [
  { href: "/admin/registration", label: "overview" },
  { href: "/admin/registration/requests", label: "requests" },
  { href: "/admin/registration/trainees", label: "trainees" },
  { href: "/admin/registration/enrollments", label: "enrollments" },
  { href: "/admin/registration/groups", label: "groups" },
  { href: "/admin/registration/payments", label: "payments" },
  { href: "/admin/registration/installments", label: "installments" },
  { href: "/admin/registration/receipts", label: "receipts" },
] as const;

/** Sub-tabs of the admin dashboard's registration & payments section. */
export function RegistrationTabs() {
  const t = useTranslations("Registrar.nav");
  const pathname = usePathname().replace(/(.)\/$/, "$1");
  return (
    <SortableNav
      ariaLabel={t("label")}
      orderKey="registration-tabs"
      variant="segmented"
      className="print:hidden"
      items={TABS.map((tab) => ({
        key: tab.href,
        href: tab.href,
        label: t(tab.label),
        active:
          tab.href === "/admin/registration"
            ? pathname === tab.href
            : pathname === tab.href || pathname.startsWith(`${tab.href}/`),
      }))}
    />
  );
}
