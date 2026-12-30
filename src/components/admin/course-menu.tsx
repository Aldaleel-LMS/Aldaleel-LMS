"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { ItemMenu } from "@/components/admin/item-menu";

/** The three dots after a course's name: the way into its settings. */
export function CourseMenu({ courseId }: { courseId: string }) {
  const t = useTranslations("Admin.course.tab");
  const router = useRouter();
  return <ItemMenu items={[{ label: t("details"), onSelect: () => router.push(`/admin/courses/edit?id=${courseId}&tab=details`) }]} />;
}
