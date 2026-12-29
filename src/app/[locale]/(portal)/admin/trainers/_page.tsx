import type { PageProps } from "@/lib/runtime/types";
import type { Metadata } from "next";
import type { Locale } from "@/i18n/routing";
import { getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { createClient } from "@/lib/supabase/server";
import { trainerOptions } from "@/lib/admin/trainer-options";
import { pick } from "@/lib/i18n/pick";
import { TrainerCourses } from "@/components/admin/trainer-courses";
import { EmptyState } from "@/components/ui/empty-state";

export async function generateMetadata({ params }: PageProps<"/[locale]/admin/trainers">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Trainers" });
  return { title: t("title") };
}

/** Which courses each trainer presents. */
export default async function TrainersPage({ params }: PageProps<"/[locale]/admin/trainers">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const l = locale as Locale;
  const [t, supabase, trainers] = await Promise.all([getTranslations("Trainers"), createClient(), trainerOptions(l)]);
  const [courses, assigned] = await Promise.all([
    supabase.from("courses").select("id, code, title_ar, title_en").neq("status", "archived").order("sort_order"),
    supabase.from("course_trainers").select("course_id, trainer_id"),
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
          />
        ))
      )}
    </>
  );
}
