"use client";

import { useTranslations } from "next-intl";
import { STATUS_STYLES } from "./status-styles";

/** Client twin of StatusBadge (which is a server component). */
export function StatusPill({ status }: { status: string }) {
  const t = useTranslations("Admin.status");
  return (
    <span
      className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_STYLES[status] ?? "bg-canvas"}`}
    >
      {t.has(status) ? t(status as "draft") : status}
    </span>
  );
}
