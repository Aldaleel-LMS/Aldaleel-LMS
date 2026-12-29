import type { PageProps } from "@/lib/runtime/types";
import type { Metadata } from "next";
import type { Locale } from "@/i18n/routing";
import { getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { createClient } from "@/lib/supabase/server";
import { pick } from "@/lib/i18n/pick";
import { CourseGroups } from "@/components/admin/course-groups";
import { CoursePicker } from "@/components/admin/course-picker";

export async function generateMetadata({ params }: PageProps<"/[locale]/admin/groups">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Groups" });
  return { title: t("title") };
}

/** The training groups of one course at a time: create them, then send each to a trainer. */
export default async function GroupsPage({ params, searchParams }: PageProps<"/[locale]/admin/groups">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const l = locale as Locale;
  const [sp, t, supabase] = await Promise.all([searchParams, getTranslations("Groups"), createClient()]);
  const { data } = await supabase.from("courses").select("id, code, title_ar, title_en").neq("status", "archived").order("sort_order");
  const courses = (data ?? []).map((c) => ({ id: c.id, label: pick(c, "title", l) ?? c.code ?? "" }));
  const course = courses.find((c) => c.id === sp.course) ?? courses[0];
  return (
    <>
      <h2 className="text-lg font-bold text-brand">{t("title")}</h2>
      <p className="text-sm text-muted">{t("intro")}</p>
      {course ? (
        <>
          <CoursePicker courses={courses} selected={course.id} />
          <CourseGroups key={course.id} courseId={course.id} />
        </>
      ) : null}
    </>
  );
}
