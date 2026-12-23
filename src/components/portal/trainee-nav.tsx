"use client";

import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";

// The trainee's side menu from the design board: my courses, my results, my receipts, my profile,
// then the pages that were already there (certificates and the AI tutor).
const ITEMS = [
  { href: "/learn", label: "courses", exact: true },
  { href: "/learn/exams", label: "results" },
  { href: "/learn/receipts", label: "receipts" },
  { href: "/account", label: "profile" },
  { href: "/learn/certificates", label: "certificates" },
  { href: "/learn/tutor", label: "tutor" },
] as const;

export function TraineeNav() {
  const t = useTranslations("Portal.trainee");
  const pathname = usePathname().replace(/(.)\/$/, "$1");
  return (
    <nav aria-label={t("nav")} className="flex gap-1 overflow-x-auto md:flex-col">
      {ITEMS.map((item) => {
        const active =
          "exact" in item && item.exact
            ? pathname === item.href ||
              pathname.startsWith("/learn/courses") ||
              pathname.startsWith("/learn/enrollments")
            : pathname === item.href || pathname.startsWith(`${item.href}/`);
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
