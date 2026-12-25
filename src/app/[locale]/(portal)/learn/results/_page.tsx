import type { PageProps } from "@/lib/runtime/types";
import type { Metadata } from "next";
import type { Locale } from "@/i18n/routing";
import { getFormatter, getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { Link } from "@/i18n/navigation";
import { requireUser } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { pick } from "@/lib/i18n/pick";
import { StatusBadge, Table } from "@/components/admin/ui";
import { EmptyState } from "@/components/ui/empty-state";
import { TraineeTabs } from "@/components/exams/trainee-tabs";

export async function generateMetadata({ params }: PageProps<"/[locale]/learn/results">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Trainee" });
  return { title: t("myResults") };
}

/** Every attempt the trainee has submitted, newest first, each with its report. */
export default async function ResultsPage({ params }: PageProps<"/[locale]/learn/results">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const l = locale as Locale;
  const user = await requireUser(l, `/${locale}/learn/results`);
  const [t, te, format, supabase] = await Promise.all([
    getTranslations("Trainee"),
    getTranslations("Exams"),
    getFormatter(),
    createClient(),
  ]);
  // Grades an attempt whose time ran out before we list it.
  await supabase.rpc("my_exams");
  const { data } = await supabase
    .from("exam_attempts")
    .select("id, attempt_no, score, passed, submitted_at, exams(title_ar, title_en, courses(title_ar, title_en))")
    .eq("user_id", user.id)
    .eq("status", "submitted")
    .order("submitted_at", { ascending: false })
    .limit(200);
  const rows = data ?? [];

  return (
    <>
      <h1 className="text-2xl font-bold text-brand">{t("title")}</h1>
      <TraineeTabs />
      {rows.length === 0 ? (
        <EmptyState>{t("noResults")}</EmptyState>
      ) : (
        <Table
          head={[
            te("fields.title"),
            te("fields.course"),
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
              <td className="px-4 py-3 text-muted">{a.exams?.courses ? pick(a.exams.courses, "title", l) : "—"}</td>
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
      )}
    </>
  );
}
