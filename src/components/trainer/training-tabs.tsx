"use client";

import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";

const TABS = [
  { href: "/admin/sessions", label: "sessions" },
  { href: "/admin/my-groups", label: "groups" },
  { href: "/admin/materials", label: "materials" },
  { href: "/admin/reports", label: "reports" },
] as const;

/** Sub-tabs of the admin dashboard's training section. */
export function TrainingTabs() {
  const t = useTranslations("Trainer.nav");
  const pathname = usePathname();
  return (
    <nav
      aria-label={t("label")}
      className="flex w-fit flex-wrap gap-1 rounded-xl border border-line bg-white p-1"
    >
      {TABS.map((tab) => {
        const on = pathname === tab.href || pathname.startsWith(`${tab.href}/`);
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
