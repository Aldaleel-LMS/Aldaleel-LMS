"use client";

import { useTranslations } from "next-intl";
import { usePathname } from "@/i18n/navigation";
import { SortableNav } from "@/components/ui/sortable-nav";

type Tab = { href: string; label: string; exact?: boolean; views?: { href: string; label: string }[] };

// Five sections. Payments and enrollments each hold related pages, shown as a small switch
// under the tabs only while you are inside that section.
const TABS: Tab[] = [
  { href: "/admin/registration", label: "overview", exact: true },
  { href: "/admin/registration/requests", label: "requests" },
  { href: "/admin/registration/trainees", label: "trainees" },
  {
    href: "/admin/registration/enrollments",
    label: "enrollmentsGroup",
    views: [
      { href: "/admin/registration/enrollments", label: "enrollments" },
      { href: "/admin/registration/groups", label: "groups" },
    ],
  },
  {
    href: "/admin/registration/payments",
    label: "paymentsGroup",
    views: [
      { href: "/admin/registration/payments", label: "payments" },
      { href: "/admin/registration/receipts", label: "receipts" },
      { href: "/admin/registration/installments", label: "installments" },
    ],
  },
];

const within = (pathname: string, href: string) => pathname === href || pathname.startsWith(`${href}/`);

/** The registration & payments section's tabs (five), plus the switch of the section you are in. */
export function RegistrationTabs() {
  const t = useTranslations("Registrar.nav");
  const pathname = usePathname().replace(/(.)\/$/, "$1");
  const isActive = (tab: Tab) =>
    tab.exact ? pathname === tab.href : (tab.views ?? [tab]).some((v) => within(pathname, v.href));
  const current = TABS.find((tab) => tab.views && isActive(tab));
  return (
    <div className="space-y-2 print:hidden">
      <SortableNav
        ariaLabel={t("label")}
        orderKey="registration-tabs-v2"
        variant="segmented"
        items={TABS.map((tab) => ({ key: tab.href, href: tab.href, label: t(tab.label), active: isActive(tab) }))}
      />
      {current?.views ? (
        <SortableNav
          ariaLabel={t(current.label)}
          orderKey={`registration-views:${current.href}`}
          variant="pills"
          items={current.views.map((v) => ({
            key: v.href,
            href: v.href,
            label: t(v.label),
            active: within(pathname, v.href),
          }))}
        />
      ) : null}
    </div>
  );
}
