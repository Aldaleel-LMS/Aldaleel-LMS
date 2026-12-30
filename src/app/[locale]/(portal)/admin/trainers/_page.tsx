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

export async function generateMetadata({ params }: PageProps<"/[locale]/admin/trainers">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Trainers" });
  return { title: t("title") };
}

/** Which courses each trainer presents, and their registrations. */
export default async function TrainersPage({ params }: PageProps<"/[locale]/admin/trainers">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const l = locale as Locale;
  const [t, supabase, trainers] = await Promise.all([getTranslations("Trainers"), createClient(), trainerOptions(l)]);
  const [courses, assigned, groups, u, statistics] = await Promise.all([
    supabase.from("courses").select("id, code, title_ar, title_en").neq("status", "archived").order("sort_order"),
    supabase.from("course_trainers").select("course_id, trainer_id"),
    supabase
      .from("course_groups")
      .select(
        "id, code, course_id, group_trainers(trainer_id), enrollments(id, status, reg_no, trainee_code, profiles!enrollments_user_id_fkey(full_name_ar, full_name_en))",
      )
      .order("code"),
    getTranslations("Users.status"),
    loadStatistics(l),
  ]);
  const options = (courses.data ?? []).map((c) => ({ id: c.id, label: pick(c, "title", l) ?? c.code ?? "" }));
  return (
    <>
      <h2 className="text-lg font-bold text-brand">{t("title")}</h2>
      <p className="text-sm text-muted">{t("intro")}</p>
      {trainers.length === 0 ? (
        <EmptyState>{t("none")}</EmptyState>
      ) : (
        trainers.map((trainer) => (
          <TrainerCourses
            key={trainer.value}
            id={trainer.value}
            name={trainer.label ?? ""}
            courses={options}
            assigned={(assigned.data ?? []).filter((a) => a.trainer_id === trainer.value).map((a) => a.course_id)}
          >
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
          </TrainerCourses>
        ))
      )}
      <InstructorStatistics {...statistics} />
    </>
  );
}
