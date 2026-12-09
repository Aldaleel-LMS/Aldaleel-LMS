import type { PageProps } from "@/lib/runtime/types";
import type { Locale } from "@/i18n/routing";
import { getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { courseOptions } from "@/lib/admin/ops-queries";
import { scopedCourse } from "@/lib/admin/course-scope";
import { AdminHeader } from "@/components/admin/ui";
import { ExamForm } from "@/components/admin/exam-forms";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";

export default async function NewExamPage({ params, searchParams }: PageProps<"/[locale]/admin/exams/new">) {
  const { locale } = await params;
  const courseId = scopedCourse(await searchParams);
  setRequestLocale(locale as Locale);
  const [t, o, courses] = await Promise.all([
    getTranslations("Exams"),
    getTranslations("Ops"),
    courseOptions(locale as Locale),
  ]);
  return (
    <>
      <AdminHeader title={t("newExam")} />
      {courses.length === 0 ? (
        <EmptyState>{o("noCourses")}</EmptyState>
      ) : (
        <Card>
          {/* Groups depend on the course: pick one after the first save. */}
          <ExamForm courses={courses} groups={[]} defaultCourseId={courseId} />
        </Card>
      )}
    </>
  );
}
