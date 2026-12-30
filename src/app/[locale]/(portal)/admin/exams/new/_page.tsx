import type { PageProps } from "@/lib/runtime/types";
import type { Locale } from "@/i18n/routing";
import { getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { courseOptions } from "@/lib/admin/ops-queries";
import { scopedCourse } from "@/lib/admin/course-scope";
import { AdminHeader } from "@/components/admin/ui";
import { ExamForm } from "@/components/admin/exam-forms";
import { getPublicSettings } from "@/lib/catalog/queries";
import { controlValue, type ControlKey } from "@/lib/site/appearance";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";

export default async function NewExamPage({ params, searchParams }: PageProps<"/[locale]/admin/exams/new">) {
  const { locale } = await params;
  const courseId = scopedCourse(await searchParams);
  setRequestLocale(locale as Locale);
  const [t, o, courses, settings] = await Promise.all([
    getTranslations("Exams"),
    getTranslations("Ops"),
    courseOptions(locale as Locale),
    getPublicSettings(),
  ]);
  const preset = (key: ControlKey) => controlValue(key, settings.get(key)?.value_ar);
  const defaults = {
    count: preset("exam.default_count"),
    minutes: preset("exam.default_minutes"),
    pass: preset("exam.default_pass"),
    attempts: preset("exam.default_attempts"),
  };
  return (
    <>
      <AdminHeader title={t("newExam")} />
      {courses.length === 0 ? (
        <EmptyState>{o("noCourses")}</EmptyState>
      ) : (
        <Card>
          <ExamForm courses={courses} defaultCourseId={courseId} defaults={defaults} />
        </Card>
      )}
    </>
  );
}
