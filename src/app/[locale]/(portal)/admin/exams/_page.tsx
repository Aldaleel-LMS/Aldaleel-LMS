import type { PageProps } from "@/lib/runtime/types";
import type { Locale } from "@/i18n/routing";
import { getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { Link } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/server";
import { pick } from "@/lib/i18n/pick";
import { scopedCourse } from "@/lib/admin/course-scope";
import { AdminHeader, StatusBadge, Table } from "@/components/admin/ui";
import { EmptyState } from "@/components/ui/empty-state";
import { CourseName } from "@/components/content/course-logo";
import { QuestionPreview } from "@/components/admin/question-preview";

export default async function ExamsPage({ params, searchParams }: PageProps<"/[locale]/admin/exams">) {
  const { locale } = await params;
  const courseId = scopedCourse(await searchParams);
  setRequestLocale(locale as Locale);
  const l = locale as Locale;
  const [t, supabase] = await Promise.all([getTranslations("Exams"), createClient()]);
  let query = supabase
    .from("exams")
    .select(
      "id, title_ar, title_en, type, status, courses(title_ar, title_en), course_groups(code), exam_questions(question_id, sort_order), exam_attempts(count)",
    )
    .order("created_at", { ascending: false });
  if (courseId) query = query.eq("course_id", courseId);
  const { data } = await query;
  const rows = data ?? [];
  return (
    <>
      <AdminHeader
        title={t("exams")}
        sub={!!courseId}
        action={{
          href: courseId ? `/admin/exams/new?course=${courseId}` : "/admin/exams/new",
          label: t("newExam"),
        }}
      />
      {rows.length === 0 ? (
        <EmptyState>{t("noExams")}</EmptyState>
      ) : (
        <Table
          head={[
            t("fields.title"),
            t("fields.course"),
            t("fields.type"),
            t("fields.questions"),
            t("fields.attempts"),
            t("preview.question"),
            t("fields.status"),
          ]}
        >
          {rows.map((x) => (
            <tr key={x.id}>
              <td className="px-4 py-3">
                <Link href={`/admin/exams/edit?id=${x.id}`}>{pick(x, "title", l)}</Link>
              </td>
              <td className="px-4 py-3 text-muted">
                {x.courses ? <CourseName title={pick(x.courses, "title", l)} /> : "—"}
                {x.course_groups ? <span className="font-latin"> · {x.course_groups.code}</span> : null}
              </td>
              <td className="px-4 py-3">{t(`types.${x.type}` as "types.practice")}</td>
              <td className="px-4 py-3 font-latin">{x.exam_questions.length}</td>
              <td className="px-4 py-3 font-latin">{x.exam_attempts[0]?.count ?? 0}</td>
              <td className="px-4 py-3">
                {x.exam_questions.length > 0 ? (
                  <QuestionPreview
                    ids={[...x.exam_questions].sort((a, b) => a.sort_order - b.sort_order).map((q) => q.question_id)}
                    label={t("preview.question")}
                    title={pick(x, "title", l) ?? ""}
                  />
                ) : (
                  "—"
                )}
              </td>
              <td className="px-4 py-3">
                <StatusBadge status={x.status} />
              </td>
            </tr>
          ))}
        </Table>
      )}
    </>
  );
}
