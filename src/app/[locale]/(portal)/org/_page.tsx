import type { PageProps } from "@/lib/runtime/types";
import type { Metadata } from "next";
import type { Locale } from "@/i18n/routing";
import { getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { Link } from "@/i18n/navigation";
import { currentOrganization, orgProgress } from "@/lib/org/queries";
import { orgSummary, untrained } from "@/lib/org/stats";
import { OrgHeader } from "@/components/org/org-header";
import { StatRow } from "@/components/trainer/stat-row";
import { EmptyState } from "@/components/ui/empty-state";
import { buttonStyles } from "@/components/ui/button";

export async function generateMetadata({ params }: PageProps<"/[locale]/org">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Portal" });
  return { title: t("org") };
}

export default async function Page({ params, searchParams }: PageProps<"/[locale]/org">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const sp = await searchParams;
  const [t, p, { list, current }] = await Promise.all([
    getTranslations("Org"),
    getTranslations("Portal"),
    currentOrganization(sp.org),
  ]);
  if (!current) return <EmptyState>{p("orgEmpty")}</EmptyState>;
  const rows = await orgProgress(current.id);
  const s = orgSummary(rows);
  const pct = (v: number | null) => (v === null ? null : `${v}%`);
  const waiting = untrained(rows).length;
  const q = { org: current.id };

  return (
    <>
      <OrgHeader title={t("overviewTitle")} org={current} list={list} locale={locale as Locale} />
      {s.employees === 0 ? (
        <EmptyState>{t("noEmployees")}</EmptyState>
      ) : (
        <>
          <StatRow
            items={[
              { label: t("stat.employees"), value: s.employees },
              { label: t("stat.registered"), value: s.registered },
              { label: t("stat.trainees"), value: s.trainees },
              { label: t("stat.completed"), value: s.completed },
              { label: t("stat.progress"), value: pct(s.progress) },
              { label: t("stat.attendance"), value: pct(s.attendance) },
              { label: t("stat.certificates"), value: s.certificates },
            ]}
          />
          <p className="text-sm text-muted">{t("statsNote")}</p>
        </>
      )}
      <div className="flex flex-wrap gap-3">
        <Link href={{ pathname: "/org/employees", query: q }} className={buttonStyles.secondary}>
          {t("seeEmployees")}
        </Link>
        {waiting > 0 ? (
          <Link
            href={{ pathname: "/org/employees", query: { ...q, tab: "untrained" } }}
            className={buttonStyles.secondary}
          >
            {t("seeUntrained", { count: waiting })}
          </Link>
        ) : null}
        <Link href={{ pathname: "/org/reports", query: q }} className={buttonStyles.secondary}>
          {t("nav.reports")}
        </Link>
      </div>
    </>
  );
}
