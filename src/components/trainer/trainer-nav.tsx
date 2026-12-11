"use client";

import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";

const ITEMS = [
  { href: "/trainer", label: "overview" },
  { href: "/trainer/groups", label: "groups" },
  { href: "/trainer/sessions", label: "sessions" },
  { href: "/trainer/materials", label: "materials" },
  { href: "/trainer/reports", label: "reports" },
  { href: "/trainer/questions", label: "questions" },
  { href: "/trainer/tutor", label: "tutor" },
  { href: "/trainer/permissions", label: "permissions" },
] as const;

export function TrainerNav() {
  const t = useTranslations("Trainer.nav");
  const pathname = usePathname();
  return (
    <nav aria-label={t("label")} className="-mx-1 flex gap-1 overflow-x-auto border-b border-line pb-px">
      {ITEMS.map((item) => {
        const active =
          item.href === "/trainer"
            ? pathname === "/trainer"
            : pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.href}
            href={item.href}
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
