"use client";

import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";

const ITEMS = [
  { href: "/org", label: "overview" },
  { href: "/org/employees", label: "employees" },
  { href: "/org/courses", label: "courses" },
  { href: "/org/reports", label: "reports" },
] as const;

export function OrgNav() {
  const t = useTranslations("Org.nav");
  const pathname = usePathname();
  const org = useSearchParams().get("org");
  return (
    <nav aria-label={t("label")} className="-mx-1 flex gap-1 overflow-x-auto border-b border-line pb-px">
      {ITEMS.map((item) => {
        const active =
          item.href === "/org"
            ? pathname === "/org"
            : pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.href}
            href={org ? { pathname: item.href, query: { org } } : item.href}
            aria-current={active ? "page" : undefined}
            className={`whitespace-nowrap border-b-2 px-3 py-2.5 text-sm no-underline ${
              active
                ? "border-brand font-semibold text-brand"
                : "border-transparent text-muted hover:text-brand"
            }`}
          >
            {t(item.label)}
          </Link>
        );
      })}
    </nav>
  );
}
