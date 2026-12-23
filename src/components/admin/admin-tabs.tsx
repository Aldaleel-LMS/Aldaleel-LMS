"use client";

import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";

/** The sections inside the dashboard. */
export function AdminTabs() {
  const t = useTranslations("Users");
  const path = usePathname().replace(/(.)\/$/, "$1");
  const active = path === "/admin" || path.startsWith("/admin/users");
  return (
    <div className="flex gap-2 border-b border-line">
      <Link
        href="/admin"
        aria-current={active ? "page" : undefined}
        className={`-mb-px border-b-2 px-4 py-2 font-semibold no-underline ${
          active ? "border-brand text-brand" : "border-transparent text-muted hover:text-brand"
        }`}
      >
        {t("title")}
      </Link>
    </div>
  );
}
