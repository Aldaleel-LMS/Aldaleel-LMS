import type { PageProps } from "@/lib/runtime/types";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { Locale } from "@/i18n/routing";
import { getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { requireUser } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { pick } from "@/lib/i18n/pick";
import { EmptyState } from "@/components/ui/empty-state";
import { ExamCards } from "@/components/exams/exam-cards";
import { uuid } from "@/lib/validation/common";
import { TraineeTabs } from "@/components/exams/trainee-tabs";

export async function generateMetadata({ params }: PageProps<"/[locale]/learn/course">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Trainee" });
  return { title: t("courseExams") };
}

export default async function CourseExamsPage({ params }: PageProps<"/[locale]/learn/course">) {
  const { locale, id } = await params;
  setRequestLocale(locale as Locale);
  const l = locale as Locale;
  await requireUser(l, `/${locale}/learn/course?id=${id}`);
  if (!uuid.safeParse(id).success) notFound();
  const [td, supabase] = await Promise.all([getTranslations("Trainee"), createClient()]);
  const [{ data }, { data: course }] = await Promise.all([
    supabase.rpc("my_exams"),
    supabase.from("courses").select("id, title_ar, title_en").eq("id", id).maybeSingle(),
  ]);
  if (!course) notFound();
  const exams = (data ?? []).filter((x) => x.course_id === id);

  return (
    <>
      <div className="flex flex-col gap-1">
        <TraineeTabs />
        <h1 className="text-2xl font-bold text-brand">{pick(course, "title", l)}</h1>
        <p className="text-sm text-muted">{td("courseExams")}</p>
      </div>
      {exams.length === 0 ? (
        <EmptyState>{td("noExams")}</EmptyState>
      ) : (
        <ExamCards exams={exams} />
      )}
    </>
  );
}
