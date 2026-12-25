"use client";

import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";

/** The two sections of the trainee dashboard. */
export function TraineeTabs() {
  const t = useTranslations("Trainee");
  const results = usePathname().startsWith("/learn/results");
  return (
    <div className="flex gap-2 border-b border-line">
      {(
        [
          ["/learn", "myExams", !results],
          ["/learn/results", "myResults", results],
        ] as const
      ).map(([href, key, active]) => (
        <Link
          key={key}
          href={href}
          aria-current={active ? "page" : undefined}
          className={`-mb-px border-b-2 px-4 py-2 font-semibold no-underline ${
            active ? "border-brand text-brand" : "border-transparent text-muted hover:text-brand"
          }`}
        >
          {t(key)}
        </Link>
      ))}
    </div>
  );
}
