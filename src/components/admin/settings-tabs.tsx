"use client";

import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";

const TABS = [
  { href: "/admin/settings", label: "tabGeneral" },
  { href: "/admin/settings/supabase", label: "tabSupabase" },
] as const;

/** Sub-navigation of Admin > Site settings. */
export function SettingsTabs() {
  const t = useTranslations("SupabaseCC");
  const pathname = usePathname();
  return (
    <nav aria-label={t("tabsLabel")} className="flex gap-2">
      {TABS.map((tab) => {
        const active = pathname.replace(/\/$/, "") === tab.href;
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={active ? "page" : undefined}
            className={`rounded-lg px-4 py-2 text-sm font-semibold no-underline ${
              active ? "bg-brand text-white hover:text-white" : "border border-line bg-white text-brand hover:border-brand-2"
            }`}
          >
            {t(tab.label)}
          </Link>
        );
      })}
    </nav>
  );
}
