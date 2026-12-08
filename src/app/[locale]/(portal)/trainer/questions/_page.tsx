import type { PageProps } from "@/lib/runtime/types";
import type { Metadata } from "next";
import type { Locale } from "@/i18n/routing";
import { getFormatter, getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { Link } from "@/i18n/navigation";
import { requireUser } from "@/lib/auth/dal";
import { pick } from "@/lib/i18n/pick";
import { myQuestions } from "@/lib/trainer/queries";
import { AdminHeader, StatusBadge } from "@/components/admin/ui";
import { QuestionBulkTable } from "@/components/admin/question-selection";
import { EmptyState } from "@/components/ui/empty-state";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/trainer/questions">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Trainer.nav" });
  return { title: t("questions") };
}

export default async function Page({ params }: PageProps<"/[locale]/trainer/questions">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const l = locale as Locale;
  const user = await requireUser(l, `/${locale}/trainer/questions`);
  const [t, e, format, rows] = await Promise.all([
    getTranslations("Trainer"),
    getTranslations("Exams"),
    getFormatter(),
    myQuestions(user),
  ]);
  return (
    <>
      <AdminHeader
        title={t("nav.questions")}
        action={{ href: "/trainer/questions/new", label: e("newQuestion") }}
      />
      <p className="text-sm text-muted">{t("questions.intro")}</p>
      <p className="text-sm">
        <Link href="/trainer/questions/transfer">{e("importExport")}</Link>
      </p>
      {rows.length === 0 ? (
        <EmptyState>{t("questions.none")}</EmptyState>
      ) : (
        <QuestionBulkTable
          mode="trainer"
          head={[e("question"), t("col.status"), t("col.updated")]}
          rows={rows.map((q) => ({
            id: q.id,
            cells: [
              <Link key="s" href={`/trainer/questions/edit?id=${q.id}`} className="line-clamp-2">
                {pick(q, "stem", l) ?? t("questions.untitled")}
              </Link>,
              <StatusBadge key="st" status={q.status} />,
              <span key="u" className="whitespace-nowrap">
                {format.dateTime(new Date(q.updated_at), { dateStyle: "medium" })}
              </span>,
            ],
          }))}
        />
      )}
    </>
  );
}
