import type { PageProps } from "@/lib/runtime/types";
import type { Locale } from "@/i18n/routing";
import { isAdmin } from "@/lib/auth/dal";
import TrainerNewQuestion from "./_trainer";
import { getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { courseOptions } from "@/lib/admin/ops-queries";
import { scopedCourse } from "@/lib/admin/course-scope";
import { AdminHeader } from "@/components/admin/ui";
import { QuestionForm } from "@/components/admin/exam-forms";
import { Card } from "@/components/ui/card";

export default async function NewQuestionPage({
  params,
  searchParams,
}: PageProps<"/[locale]/admin/questions/new">) {
  const { locale } = await params;
  // A trainer without the admin role works on the questions they proposed (staff approve them).
  if (!(await isAdmin())) return <TrainerNewQuestion params={params} searchParams={searchParams} />;
  setRequestLocale(locale as Locale);
  const courseId = scopedCourse(await searchParams);
  const [t, courses] = await Promise.all([getTranslations("Exams"), courseOptions(locale as Locale)]);
  return (
    <>
      <AdminHeader title={t("newQuestion")} />
      <p className="text-sm text-muted">{t("bankNote")}</p>
      <Card>
        <QuestionForm courses={courses} defaultCourseId={courseId} />
      </Card>
    </>
  );
}
