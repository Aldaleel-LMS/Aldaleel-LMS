import type { PageProps } from "@/lib/runtime/types";
import type { Metadata } from "next";
import type { Locale } from "@/i18n/routing";
import { getFormatter, getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { Link } from "@/i18n/navigation";
import { requireUser } from "@/lib/auth/dal";
import { pick } from "@/lib/i18n/pick";
import { myQuestions } from "@/lib/trainer/queries";
import { AdminHeader, StatusBadge, Table } from "@/components/admin/ui";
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
        <Table head={[e("question"), t("col.status"), t("col.updated")]}>
          {rows.map((q) => (
            <tr key={q.id}>
              <td className="max-w-md px-4 py-3">
                <Link href={`/trainer/questions/edit?id=${q.id}`} className="line-clamp-2">
                  {pick(q, "stem", l) ?? t("questions.untitled")}
                </Link>
              </td>
              <td className="px-4 py-3">
                <StatusBadge status={q.status} />
              </td>
              <td className="px-4 py-3 whitespace-nowrap">
                {format.dateTime(new Date(q.updated_at), { dateStyle: "medium" })}
              </td>
            </tr>
          ))}
        </Table>
      )}
    </>
  );
}
