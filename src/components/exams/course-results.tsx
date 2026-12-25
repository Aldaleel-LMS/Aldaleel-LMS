import { getFormatter, getLocale, getTranslations } from "@/lib/runtime/intl-server";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { createClient } from "@/lib/supabase/server";
import { pick } from "@/lib/i18n/pick";
import { StatusBadge, Table } from "@/components/admin/ui";
import { EmptyState } from "@/components/ui/empty-state";

/** Every attempt the trainee has submitted in one course, newest first, each with its report. */
export async function CourseResults({ courseId, userId }: { courseId: string; userId: string }) {
  const [t, te, format, locale, supabase] = await Promise.all([
    getTranslations("Trainee"),
    getTranslations("Exams"),
    getFormatter(),
    getLocale(),
    createClient(),
  ]);
  const l = locale as Locale;
  const { data } = await supabase
    .from("exam_attempts")
    .select("id, attempt_no, score, passed, submitted_at, exams!inner(title_ar, title_en, course_id)")
    .eq("user_id", userId)
    .eq("exams.course_id", courseId)
    .eq("status", "submitted")
    .order("submitted_at", { ascending: false })
    .limit(200);
  const rows = data ?? [];
  if (rows.length === 0) return <EmptyState>{t("noResults")}</EmptyState>;
  return (
    <Table
      head={[
        te("fields.title"),
        te("fields.attempt"),
        te("fields.score"),
        te("fields.result"),
        te("fields.submitted"),
        t("report"),
      ]}
    >
      {rows.map((a) => (
        <tr key={a.id}>
          <td className="px-4 py-3">{a.exams ? pick(a.exams, "title", l) : "—"}</td>
          <td className="px-4 py-3 font-latin">{a.attempt_no}</td>
          <td className="px-4 py-3 font-latin">{a.score === null ? "—" : `${format.number(a.score)}%`}</td>
          <td className="px-4 py-3">
            <StatusBadge status={a.passed ? "passed" : "failed"} />
          </td>
          <td className="px-4 py-3 text-muted">
            {a.submitted_at ? format.dateTime(new Date(a.submitted_at), { dateStyle: "medium", timeStyle: "short" }) : "—"}
          </td>
          <td className="px-4 py-3">
            <Link href={`/learn/exams/result?attemptId=${a.id}`}>{t("view")}</Link>
          </td>
        </tr>
      ))}
    </Table>
  );
}
