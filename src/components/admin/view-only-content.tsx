"use client";

import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { usePathname } from "@/i18n/navigation";
import { ReadOnlyContext } from "@/components/ui/read-only";
import { Alert } from "@/components/ui/alert";

const SETTINGS_TABS = ["details", "students", "groups"];

/** For the administration: course content is for viewing; course settings and groups stay editable. */
export function ViewOnlyContent({ children }: { children: React.ReactNode }) {
  const t = useTranslations("Admin.course");
  const pathname = usePathname();
  const tab = useSearchParams().get("tab") ?? "";
  const viewOnly =
    ["/admin/courses/lesson", "/admin/questions", "/admin/exams"].some((p) => pathname === p || pathname.startsWith(`${p}/`)) ||
    (pathname.replace(/\/$/, "") === "/admin/courses/edit" && !SETTINGS_TABS.includes(tab));
  return (
    <ReadOnlyContext.Provider value={viewOnly}>
      {viewOnly ? <Alert tone="info">{t("viewOnly")}</Alert> : null}
      {children}
    </ReadOnlyContext.Provider>
  );
}
