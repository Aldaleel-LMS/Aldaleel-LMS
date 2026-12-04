import type { PageProps } from "@/lib/runtime/types";
import type { Metadata } from "next";
import type { Locale } from "@/i18n/routing";
import { getFormatter, getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { pick } from "@/lib/i18n/pick";
import { currentOrganization, orgProgress } from "@/lib/org/queries";
import { rowPercent, type ProgressRow } from "@/lib/org/stats";
import { OrgHeader } from "@/components/org/org-header";
import { Table } from "@/components/admin/ui";
import { EmptyState } from "@/components/ui/empty-state";

export async function generateMetadata({ params }: PageProps<"/[locale]/org/courses">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Org" });
  return { title: t("coursesTitle") };
}

export default async function Page({ params, searchParams }: PageProps<"/[locale]/org/courses">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const l = locale as Locale;
  const sp = await searchParams;
  const [t, p, format, { list, current }] = await Promise.all([
    getTranslations("Org"),
    getTranslations("Portal"),
    getFormatter(),
    currentOrganization(sp.org),
  ]);
  if (!current) return <EmptyState>{p("orgEmpty")}</EmptyState>;
  const rows = (await orgProgress(current.id)).filter((r) => r.enrollment_id);
  const groups = new Map<string, ProgressRow[]>();
  for (const r of rows) {
    const k = `${r.course_id}|${r.group_code}`;
    groups.set(k, [...(groups.get(k) ?? []), r]);
  }
  const day = (d: string | null) =>
    d ? format.dateTime(new Date(`${d}T12:00:00Z`), { dateStyle: "medium", timeZone: "UTC" }) : "—";

  return (
    <>
      <OrgHeader title={t("coursesTitle")} org={current} list={list} locale={l} />
      {groups.size === 0 ? (
        <EmptyState>{t("noTraining")}</EmptyState>
      ) : (
        <Table
          head={[
            t("col.course"),
            t("col.group"),
            t("col.dates"),
            t("col.trainees"),
            t("col.completedCount"),
            t("col.progress"),
          ]}
        >
          {[...groups.entries()].map(([k, g]) => {
            const first = g[0];
            const percents = g.map(rowPercent).filter((v): v is number => v !== null);
            const avg = percents.length
              ? Math.round(percents.reduce((a, b) => a + b, 0) / percents.length)
              : null;
            return (
              <tr key={k}>
                <td className="px-4 py-3 font-semibold">{pick(first, "course_title", l)}</td>
                <td className="px-4 py-3 font-latin">{first.group_code}</td>
                <td className="px-4 py-3 whitespace-nowrap">
                  {day(first.starts_on)} – {day(first.ends_on)}
                </td>
                <td className="px-4 py-3 font-latin">{g.length}</td>
                <td className="px-4 py-3 font-latin">
                  {g.filter((r) => r.enrollment_status === "completed").length}
                </td>
                <td className="px-4 py-3 font-latin">{avg === null ? "—" : `${avg}%`}</td>
              </tr>
            );
          })}
        </Table>
      )}
    </>
  );
}
