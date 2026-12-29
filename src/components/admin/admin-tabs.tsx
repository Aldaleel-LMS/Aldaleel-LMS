"use client";

import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";

/** The sections inside the dashboard. */
export function AdminTabs() {
  const t = useTranslations("AdminTabs");
  const path = usePathname().replace(/(.)\/$/, "$1");
  const users = path === "/admin" || path.startsWith("/admin/users");
  const subscribers = path.startsWith("/admin/subscribers");
  const settings = path.startsWith("/admin/settings");
  const trainers = path.startsWith("/admin/trainers");
  const groups = path.startsWith("/admin/groups");
  const certificates = path.startsWith("/admin/certificates");
  const instructors = path.startsWith("/admin/instructors");
  const statistics = path.startsWith("/admin/statistics");
  return (
    <div className="flex flex-wrap gap-2 border-b border-line">
      {(
        [
          ["/admin", "users", users],
          ["/admin/subscribers", "subscribers", subscribers],
          ["/admin/trainers", "trainers", trainers],
          ["/admin/groups", "groups", groups],
          ["/admin/courses", "courses", !users && !trainers && !groups && !subscribers && !settings && !certificates && !instructors && !statistics],
          ["/admin/certificates", "certificates", certificates],
          ["/admin/instructors", "instructors", instructors],
          ["/admin/statistics", "statistics", statistics],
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
