import type { PageProps } from "@/lib/runtime/types";
import type { Locale } from "@/i18n/routing";
import { getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { certificationOptions, courseOptions } from "@/lib/admin/ops-queries";
import { scopedCourse } from "@/lib/admin/course-scope";
import { AdminHeader } from "@/components/admin/ui";
import { QuestionForm } from "@/components/admin/exam-forms";
import { Card } from "@/components/ui/card";

export default async function NewQuestionPage({
  params,
  searchParams,
}: PageProps<"/[locale]/admin/questions/new">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const courseId = scopedCourse(await searchParams);
  const [t, certs, courses] = await Promise.all([
    getTranslations("Exams"),
    certificationOptions(locale as Locale),
    courseOptions(locale as Locale),
  ]);
  return (
    <>
      <AdminHeader title={t("newQuestion")} />
      <p className="text-sm text-muted">{t("bankNote")}</p>
      <Card>
        <QuestionForm certifications={certs} courses={courses} defaultCourseId={courseId} />
      </Card>
    </>
  );
}
