import type { PageProps } from "@/lib/runtime/types";
import type { Metadata } from "next";
import type { Locale } from "@/i18n/routing";
import { getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { createClient } from "@/lib/supabase/server";
import { trainerOptions } from "@/lib/admin/trainer-options";
import { pick } from "@/lib/i18n/pick";
import { TrainerCourses } from "@/components/admin/trainer-courses";
import { InstructorStatistics } from "@/components/admin/instructor-statistics";
import { loadStatistics } from "@/lib/statistics/load";
import { EmptyState } from "@/components/ui/empty-state";
import { Card } from "@/components/ui/card";
import { SubTabs } from "@/components/admin/sub-tabs";

export async function generateMetadata({ params }: PageProps<"/[locale]/admin/trainers">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Trainers" });
  return { title: t("title") };
}

const TABS = ["courses", "groups", "statistics"] as const;

/** Which courses each trainer presents, who is in their groups, and their registrations. */
export default async function TrainersPage({ params, searchParams }: PageProps<"/[locale]/admin/trainers">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const l = locale as Locale;
  const sp = await searchParams;
  const tab = TABS.find((x) => x === sp.tab) ?? "courses";
  const t = await getTranslations("Trainers");
  return (
    <>
      <h2 className="text-lg font-bold text-brand">{t("title")}</h2>
      <SubTabs
        label={t("title")}
        tabs={TABS.map((x) => ({
          href: x === "courses" ? "/admin/trainers" : `/admin/trainers?tab=${x}`,
          text: t(`tab.${x}`),
          active: x === tab,
        }))}
      />
      {tab === "statistics" ? <InstructorStatistics {...await loadStatistics(l)} /> : <Trainers locale={l} tab={tab} />}
    </>
  );
}

/** One card per trainer: their course ticks, or their groups and trainees. */
async function Trainers({ locale: l, tab }: { locale: Locale; tab: "courses" | "groups" }) {
  const [t, supabase, trainers] = await Promise.all([getTranslations("Trainers"), createClient(), trainerOptions(l)]);
  const [courses, assigned, groups, u] = await Promise.all([
    supabase.from("courses").select("id, code, title_ar, title_en").neq("status", "archived").order("sort_order"),
    supabase.from("course_trainers").select("course_id, trainer_id"),
    supabase
      .from("course_groups")
      .select(
        "id, code, course_id, group_trainers(trainer_id), enrollments(id, status, reg_no, trainee_code, profiles!enrollments_user_id_fkey(full_name_ar, full_name_en))",
      )
      .order("code"),
    getTranslations("Users.status"),
  ]);
  const options = (courses.data ?? []).map((c) => ({ id: c.id, label: pick(c, "title", l) ?? c.code ?? "" }));
  if (trainers.length === 0) return <EmptyState>{t("none")}</EmptyState>;
  if (tab === "courses") {
    return (
      <>
        <p className="text-sm text-muted">{t("intro")}</p>
        {trainers.map((trainer) => (
          <TrainerCourses
            key={trainer.value}
            id={trainer.value}
            name={trainer.label ?? ""}
            courses={options}
            assigned={(assigned.data ?? []).filter((a) => a.trainer_id === trainer.value).map((a) => a.course_id)}
          />
        ))}
      </>
    );
  }
  return trainers.map((trainer) => (
    <Card key={trainer.value} className="flex flex-col gap-3">
      <h3 className="font-semibold text-brand">{trainer.label}</h3>
      {/* Each of their courses, with its groups and who is in them. */}
      {options.map((course) => {
        const theirs = (groups.data ?? []).filter(
          (g) => g.course_id === course.id && g.group_trainers.some((x) => x.trainer_id === trainer.value),
        );
        const given = (assigned.data ?? []).some((a) => a.trainer_id === trainer.value && a.course_id === course.id);
        if (!given && theirs.length === 0) return null;
        return (
          <div key={course.id} className="flex flex-col gap-2 border-t border-line pt-3">
            <h4 className="font-semibold text-brand">
              <bdi>{course.label}</bdi>
            </h4>
            {theirs.length === 0 ? <p className="text-sm text-muted">{t("noGroups")}</p> : null}
            {theirs.map((g) => (
              <div key={g.id} className="flex flex-col gap-1 ps-3">
                <p className="text-sm font-semibold">
                  <bdi dir="ltr">{g.code}</bdi>
                </p>
                {g.enrollments.length === 0 ? (
                  <p className="text-sm text-muted">{t("noTrainees")}</p>
                ) : (
                  <ol className="list-inside list-decimal text-sm">
                    {[...g.enrollments]
                      .sort((a, b) => (a.reg_no ?? a.trainee_code ?? "").localeCompare(b.reg_no ?? b.trainee_code ?? ""))
                      .map((e) => (
                        <li key={e.id}>
                          <bdi>{(e.profiles && pick(e.profiles, "full_name", l)) || "—"}</bdi>{" "}
                          <bdi dir="ltr" className="text-muted">
                            {e.reg_no ?? e.trainee_code}
                          </bdi>
                          {e.status === "cancelled" ? <span className="ms-2 font-medium text-danger">{u("cancelled")}</span> : null}
                        </li>
                      ))}
                  </ol>
                )}
              </div>
            ))}
          </div>
        );
      })}
    </Card>
  ));
}
