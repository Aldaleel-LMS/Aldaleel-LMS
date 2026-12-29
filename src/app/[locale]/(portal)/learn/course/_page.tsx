import type { PageProps } from "@/lib/runtime/types";
import { ProtectContent } from "@/components/learning/protect-content";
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
import { COURSE_SECTIONS, CourseSectionTabs, TraineeTabs } from "@/components/exams/trainee-tabs";
import { CourseDocuments, CourseVideos } from "@/components/learning/course-material";
import { CourseCertificate } from "@/components/learning/course-certificate";
import { CourseResults } from "@/components/exams/course-results";

export async function generateMetadata({ params }: PageProps<"/[locale]/learn/course">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Trainee" });
  return { title: t("courseExams") };
}

/** One registered course: material, exams, results and certificate. */
export default async function CoursePage({ params, searchParams }: PageProps<"/[locale]/learn/course">) {
  const { locale, id } = await params;
  setRequestLocale(locale as Locale);
  const l = locale as Locale;
  const user = await requireUser(l, `/${locale}/learn/course?id=${id}`);
  const asked = (await searchParams).tab;
  const tab = COURSE_SECTIONS.find((s) => s === asked) ?? "videos";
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
      <ProtectContent />
      <div className="flex flex-col gap-1">
        <TraineeTabs />
        <h1 className="text-2xl font-bold text-brand">{pick(course, "title", l)}</h1>
      </div>
      <CourseSectionTabs courseId={course.id} active={tab} />
      {tab === "videos" ? (
        <CourseVideos courseId={course.id} locale={l} />
      ) : tab === "files" ? (
        <CourseDocuments courseId={course.id} locale={l} />
      ) : tab === "results" ? (
        <CourseResults courseId={course.id} userId={user.id} />
      ) : tab === "certificate" ? (
        <CourseCertificate courseId={course.id} userId={user.id} locale={l} />
      ) : exams.length === 0 ? (
        <EmptyState>{td("noExams")}</EmptyState>
      ) : (
        <ExamCards exams={exams} />
      )}
    </>
  );
}
