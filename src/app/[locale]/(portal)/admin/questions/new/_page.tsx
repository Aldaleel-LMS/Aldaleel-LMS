import type { PageProps } from "@/lib/runtime/types";
import type { Locale } from "@/i18n/routing";
import { getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { courseOptions } from "@/lib/admin/ops-queries";
import { scopedCourse } from "@/lib/admin/course-scope";
import { AdminHeader } from "@/components/admin/ui";
import { QuestionForm } from "@/components/admin/exam-forms";
import { Card } from "@/components/ui/card";
import { createClient } from "@/lib/supabase/server";

export default async function NewQuestionPage({
  params,
  searchParams,
}: PageProps<"/[locale]/admin/questions/new">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const courseId = scopedCourse(await searchParams);
  const supabase = await createClient();
  const [t, courses, { data: cases }] = await Promise.all([
    getTranslations("Exams"),
    courseOptions(locale as Locale),
    supabase.from("question_cases").select("id, title").order("title"),
  ]);
  return (
    <>
      <AdminHeader title={t("newQuestion")} />
      <p className="text-sm text-muted">{t("bankNote")}</p>
      <Card>
        <QuestionForm
          courses={courses}
          defaultCourseId={courseId}
          cases={(cases ?? []).map((c) => ({ value: c.id, label: c.title }))}
        />
      </Card>
    </>
  );
}
