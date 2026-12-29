"use client";

import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { usePathname } from "@/i18n/navigation";
import { Alert } from "@/components/ui/alert";

const CONTENT_TABS = ["content", "files", "questions", "exams"];

/** For the administration: course settings and groups open; the content is the trainer's alone. */
export function NoContent({ children }: { children: React.ReactNode }) {
  const t = useTranslations("Admin.course");
  const pathname = usePathname().replace(/(.)\/$/, "$1");
  const tab = useSearchParams().get("tab") ?? "";
  const content =
    ["/admin/courses/lesson", "/admin/questions", "/admin/exams"].some((p) => pathname === p || pathname.startsWith(`${p}/`)) ||
    (pathname === "/admin/courses/edit" && CONTENT_TABS.includes(tab));
  return content ? <Alert tone="info">{t("trainerOnly")}</Alert> : children;
}
