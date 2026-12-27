"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { createClient } from "@/lib/supabase/client";
import { pick } from "@/lib/i18n/pick";
import type { Locale } from "@/i18n/routing";

type Option = { id: string; label: string };

/** The course and trainer a new trainee wants; the registrar places them in a group. */
export function SignupChoices() {
  const t = useTranslations("Auth");
  const locale = useLocale() as Locale;
  const [courses, setCourses] = useState<Option[]>([]);
  const [trainers, setTrainers] = useState<Option[]>([]);
  useEffect(() => {
    const supabase = createClient();
    supabase
      .from("courses")
      .select("id, title_ar, title_en")
      .eq("status", "published")
      .order("sort_order")
      .then(({ data }) => setCourses((data ?? []).map((c) => ({ id: c.id, label: pick(c, "title", locale) ?? "" }))));
    supabase
      .rpc("public_trainers")
      .then(({ data }) => setTrainers((data ?? []).map((p) => ({ id: p.id, label: pick(p, "name", locale) ?? "" }))));
  }, [locale]);
  const select = (name: string, label: string, options: Option[]) => (
    <label className="flex flex-col gap-1.5 text-sm font-medium">
      {label}
      <select name={name} defaultValue="" className="min-h-11 rounded-lg border border-line bg-white px-3 text-base font-normal">
        <option value="">{t("choose")}</option>
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
  return (
    <>
      {select("courseId", t("wantedCourse"), courses)}
      {select("trainerId", t("wantedTrainer"), trainers)}
    </>
  );
}
