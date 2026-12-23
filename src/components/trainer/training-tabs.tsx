"use client";

import { useTranslations } from "next-intl";
import { usePathname } from "@/i18n/navigation";
import { SortableNav } from "@/components/ui/sortable-nav";

const TABS = [
  { href: "/admin/sessions", label: "sessions" },
  { href: "/admin/my-groups", label: "groups" },
  { href: "/admin/materials", label: "materials" },
  { href: "/admin/progress", label: "progress" },
  { href: "/admin/reports", label: "reports" },
] as const;

/** Sub-tabs of the admin dashboard's training section. */
export function TrainingTabs() {
  const t = useTranslations("Trainer.nav");
  const pathname = usePathname();
  return (
    <SortableNav
      ariaLabel={t("label")}
      orderKey="training-tabs"
      variant="segmented"
      items={TABS.map((tab) => ({
        key: tab.href,
        href: tab.href,
        label: t(tab.label),
        active: pathname === tab.href || pathname.startsWith(`${tab.href}/`),
      }))}
    />
  );
}
