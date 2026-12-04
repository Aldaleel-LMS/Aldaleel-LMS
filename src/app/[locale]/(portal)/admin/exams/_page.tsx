import type { PageProps } from "@/lib/runtime/types";
import type { Locale } from "@/i18n/routing";
import { getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { Link } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/server";
import { pick } from "@/lib/i18n/pick";
import { AdminHeader, StatusBadge, Table } from "@/components/admin/ui";
import { EmptyState } from "@/components/ui/empty-state";

export default async function ExamsPage({ params }: PageProps<"/[locale]/admin/exams">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const l = locale as Locale;
  const [t, supabase] = await Promise.all([getTranslations("Exams"), createClient()]);
  const { data } = await supabase
    .from("exams")
    .select(
      "id, title_ar, title_en, type, status, courses(title_ar, title_en), course_groups(code), exam_questions(count), exam_attempts(count)",
    )
    .order("created_at", { ascending: false });
  const rows = data ?? [];
  return (
    <>
      <AdminHeader title={t("exams")} action={{ href: "/admin/exams/new", label: t("newExam") }} />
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
            t("fields.status"),
          ]}
        >
          {rows.map((x) => (
            <tr key={x.id}>
              <td className="px-4 py-3">
                <Link href={`/admin/exams/edit?id=${x.id}`}>{pick(x, "title", l)}</Link>
              </td>
              <td className="px-4 py-3 text-muted">
                {x.courses ? pick(x.courses, "title", l) : "—"}
                {x.course_groups ? <span className="font-latin"> · {x.course_groups.code}</span> : null}
              </td>
              <td className="px-4 py-3">{t(`types.${x.type}` as "types.practice")}</td>
              <td className="px-4 py-3 font-latin">{x.exam_questions[0]?.count ?? 0}</td>
              <td className="px-4 py-3 font-latin">{x.exam_attempts[0]?.count ?? 0}</td>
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
