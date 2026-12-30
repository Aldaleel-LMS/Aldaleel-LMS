import type { PageProps } from "@/lib/runtime/types";
import type { Metadata } from "next";
import type { Locale } from "@/i18n/routing";
import { getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { createClient } from "@/lib/supabase/server";
import { pick } from "@/lib/i18n/pick";
import { CourseGroups } from "@/components/admin/course-groups";
import { CoursePicker } from "@/components/admin/course-picker";
import { SubTabs } from "@/components/admin/sub-tabs";
import { EmptyState } from "@/components/ui/empty-state";
import { trainerOptions } from "@/lib/admin/trainer-options";

export async function generateMetadata({ params }: PageProps<"/[locale]/admin/groups">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Groups" });
  return { title: t("title") };
}

/** The training groups, a tab per trainer and one course at a time: create them, then send them. */
export default async function GroupsPage({ params, searchParams }: PageProps<"/[locale]/admin/groups">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const l = locale as Locale;
  const [sp, t, supabase, trainers] = await Promise.all([searchParams, getTranslations("Groups"), createClient(), trainerOptions(l)]);
  const [{ data }, assigned, groups] = await Promise.all([
    supabase.from("courses").select("id, code, title_ar, title_en").neq("status", "archived").order("sort_order"),
    supabase.from("course_trainers").select("course_id, trainer_id"),
    supabase.from("course_groups").select("course_id, group_trainers(trainer_id)"),
  ]);
  // A group with no trainer yet is kept in a tab of its own, shown only while there is one.
  const unassigned = (groups.data ?? []).filter((g) => g.group_trainers.length === 0);
  const tabs = [
    ...trainers.map((x) => ({ id: x.value, text: x.label ?? "" })),
    ...(unassigned.length > 0 || trainers.length === 0 ? [{ id: "none", text: t("noTrainer") }] : []),
  ];
  const tab = tabs.find((x) => x.id === sp.trainer)?.id ?? tabs[0]?.id ?? "none";
  const theirs = (courseId: string) =>
    tab === "none" ||
    (assigned.data ?? []).some((a) => a.trainer_id === tab && a.course_id === courseId) ||
    (groups.data ?? []).some((g) => g.course_id === courseId && g.group_trainers.some((x) => x.trainer_id === tab));
  const courses = (data ?? [])
    .filter((c) => theirs(c.id))
    .map((c) => ({ id: c.id, label: pick(c, "title", l) ?? c.code ?? "" }));
  const course = courses.find((c) => c.id === sp.course) ?? courses[0];
  return (
    <>
      <h2 className="text-lg font-bold text-brand">{t("title")}</h2>
      <SubTabs
        label={t("title")}
        tabs={tabs.map((x) => ({ href: `/admin/groups?trainer=${x.id}`, text: x.text, active: x.id === tab }))}
      />
      <p className="text-sm text-muted">{t("intro")}</p>
      {course ? (
        <>
          <CoursePicker courses={courses} selected={course.id} trainer={tab} />
          <CourseGroups key={`${tab}-${course.id}`} courseId={course.id} trainerId={tab === "none" ? "" : tab} />
        </>
      ) : (
        <EmptyState>{t("noCourses")}</EmptyState>
      )}
    </>
  );
}
