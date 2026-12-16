"use client";

import { useTranslations } from "next-intl";
import { usePathname } from "@/i18n/navigation";
import { SortableNav } from "@/components/ui/sortable-nav";

const TABS = [
  { href: "/admin/settings", label: "tabGeneral" },
  { href: "/admin/settings/supabase", label: "tabSupabase" },
] as const;

/** Sub-navigation of Admin > Site settings. */
export function SettingsTabs() {
  const t = useTranslations("SupabaseCC");
  const pathname = usePathname();
  return (
    <SortableNav
      ariaLabel={t("tabsLabel")}
      orderKey="settings-tabs"
      variant="pills"
      items={TABS.map((tab) => ({
        key: tab.href,
        href: tab.href,
        label: t(tab.label),
        active: pathname.replace(/\/$/, "") === tab.href,
      }))}
    />
  );
}
