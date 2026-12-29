"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";

export function CoursePicker({ courses, selected }: { courses: { id: string; label: string }[]; selected: string }) {
  const t = useTranslations("Groups");
  const router = useRouter();
  return (
    <label className="flex max-w-xl flex-col gap-1 text-sm font-medium">
      {t("course")}
      <select
        value={selected}
        onChange={(e) => router.push(`/admin/groups?course=${e.target.value}`)}
        className="min-h-11 rounded-lg border border-line bg-white px-3 font-normal"
      >
        {courses.map((c) => (
          <option key={c.id} value={c.id}>
            {c.label}
          </option>
        ))}
      </select>
    </label>
  );
}
