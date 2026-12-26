"use client";

import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";

/** The sections inside the dashboard. */
export function AdminTabs() {
  const t = useTranslations("AdminTabs");
  const path = usePathname().replace(/(.)\/$/, "$1");
  const users = path === "/admin" || path.startsWith("/admin/users");
  const settings = path.startsWith("/admin/settings");
  const certificates = path.startsWith("/admin/certificates");
  return (
    <div className="flex gap-2 border-b border-line">
      {(
        [
          ["/admin", "users", users],
          ["/admin/courses", "courses", !users && !settings && !certificates],
          ["/admin/certificates", "certificates", certificates],
          ["/admin/settings", "settings", settings],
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
