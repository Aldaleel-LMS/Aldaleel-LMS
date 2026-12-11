import type { PageProps } from "@/lib/runtime/types";
import type { Metadata } from "next";
import type { Locale } from "@/i18n/routing";
import { getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { Link } from "@/i18n/navigation";
import { requireUser } from "@/lib/auth/dal";
import { pick } from "@/lib/i18n/pick";
import { myGroups, roster } from "@/lib/trainer/queries";
import { groupSummary } from "@/lib/trainer/stats";
import { StatusBadge, Table } from "@/components/admin/ui";
import { EmptyState } from "@/components/ui/empty-state";
import { CourseName } from "@/components/content/course-logo";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/trainer/reports">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Trainer.nav" });
  return { title: t("reports") };
}

export default async function Page({ params }: PageProps<"/[locale]/trainer/reports">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const l = locale as Locale;
  const user = await requireUser(l, `/${locale}/trainer/reports`);
  const [t, groups] = await Promise.all([getTranslations("Trainer"), myGroups(user)]);
  const rows = await Promise.all(groups.map(async (g) => ({ g, s: groupSummary(await roster(g.group_id)) })));
  const pct = (v: number | null) => (v === null ? "—" : `${v}%`);

  return (
    <>
      <h1 className="text-2xl font-bold text-brand">{t("nav.reports")}</h1>
      <p className="text-sm text-muted">{t("report.intro")}</p>
      {groups.length === 0 ? (
        <EmptyState>{t("noGroups")}</EmptyState>
      ) : (
        <Table
          head={[
            t("col.group"),
            t("col.course"),
            t("col.trainees"),
            t("col.sessions"),
            t("report.avgProgress"),
            t("report.attendanceRate"),
            t("report.passRate"),
            t("col.status"),
          ]}
        >
          {rows.map(({ g, s }) => (
            <tr key={g.group_id}>
              <td className="px-4 py-3">
                <Link href={`/trainer/groups/view?id=${g.group_id}`} className="font-semibold">
                  {g.code}
                </Link>
              </td>
              <td className="px-4 py-3">
                <CourseName id={g.course_id} slug={g.course_slug} title={pick(g, "course_title", l)} />
              </td>
              <td className="px-4 py-3 font-latin">{s.trainees}</td>
              <td className="px-4 py-3 font-latin">
                {g.sessions_done}/{g.sessions_total}
              </td>
              <td className="px-4 py-3 font-latin">{pct(s.avgProgress)}</td>
              <td className="px-4 py-3 font-latin">{pct(s.attendanceRate)}</td>
              <td className="px-4 py-3 font-latin">{pct(s.passRate)}</td>
              <td className="px-4 py-3">
                <StatusBadge status={g.status} />
              </td>
            </tr>
          ))}
        </Table>
      )}
      <p className="text-xs text-muted">{t("report.definitions")}</p>
    </>
  );
}
