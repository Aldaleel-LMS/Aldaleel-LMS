import type { PageProps } from "@/lib/runtime/types";
import type { Metadata } from "next";
import type { Locale } from "@/i18n/routing";
import { getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { Link } from "@/i18n/navigation";
import { pick } from "@/lib/i18n/pick";
import { currentOrganization, orgProgress } from "@/lib/org/queries";
import { rowAttendance, rowPercent, untrained } from "@/lib/org/stats";
import { OrgHeader } from "@/components/org/org-header";
import { StatusBadge, Table } from "@/components/admin/ui";
import { EmptyState } from "@/components/ui/empty-state";
import { buttonStyles } from "@/components/ui/button";

export async function generateMetadata({ params }: PageProps<"/[locale]/org/employees">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Org" });
  return { title: t("employeesTitle") };
}

export default async function Page({ params, searchParams }: PageProps<"/[locale]/org/employees">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const l = locale as Locale;
  const sp = await searchParams;
  const [t, p, { list, current }] = await Promise.all([
    getTranslations("Org"),
    getTranslations("Portal"),
    currentOrganization(sp.org),
  ]);
  if (!current) return <EmptyState>{p("orgEmpty")}</EmptyState>;
  const rows = await orgProgress(current.id);
  const tab = sp.tab === "untrained" ? "untrained" : "training";
  const trained = rows.filter((r) => r.enrollment_id);
  const waiting = untrained(rows);
  const pct = (v: number | null) => (v === null ? "—" : `${v}%`);
  const tabClass = (on: boolean) =>
    `rounded-full px-4 py-2 text-sm no-underline ${on ? "bg-brand text-white" : "bg-white text-brand border border-line"}`;

  return (
    <>
      <OrgHeader title={t("employeesTitle")} org={current} list={list} locale={l} />
      <nav aria-label={t("employeesTitle")} className="flex flex-wrap gap-2">
        <Link
          href={{ pathname: "/org/employees", query: { org: current.id } }}
          aria-current={tab === "training" ? "page" : undefined}
          className={tabClass(tab === "training")}
        >
          {t("tabTraining")} <span className="font-latin">({trained.length})</span>
        </Link>
        <Link
          href={{ pathname: "/org/employees", query: { org: current.id, tab: "untrained" } }}
          aria-current={tab === "untrained" ? "page" : undefined}
          className={tabClass(tab === "untrained")}
        >
          {t("tabUntrained")} <span className="font-latin">({waiting.length})</span>
        </Link>
      </nav>

      {tab === "training" ? (
        trained.length === 0 ? (
          <EmptyState>{t("noTraining")}</EmptyState>
        ) : (
          <Table
            head={[
              t("col.employee"),
              t("col.course"),
              t("col.progress"),
              t("col.attendance"),
              t("col.exams"),
              t("col.certificates"),
              t("col.status"),
            ]}
          >
            {trained.map((r) => (
              <tr key={r.enrollment_id}>
                <td className="px-4 py-3">
                  <div className="font-semibold">{r.employee_name}</div>
                  {r.employee_no ? (
                    <div className="font-latin text-xs text-muted" dir="ltr">
                      {r.employee_no}
                    </div>
                  ) : null}
                </td>
                <td className="px-4 py-3">
                  <div>{pick(r, "course_title", l)}</div>
                  <div className="font-latin text-xs text-muted">{r.group_code}</div>
                </td>
                <td className="px-4 py-3 font-latin">{pct(rowPercent(r))}</td>
                <td className="px-4 py-3 font-latin">{pct(rowAttendance(r))}</td>
                <td className="px-4 py-3 font-latin">
                  {r.exams_taken
                    ? t("examsPassed", { passed: r.exams_passed ?? 0, taken: r.exams_taken })
                    : "—"}
                </td>
                <td className="px-4 py-3 font-latin">{r.certificates ?? 0}</td>
                <td className="px-4 py-3">
                  <StatusBadge status={r.enrollment_status ?? "pending"} />
                </td>
              </tr>
            ))}
          </Table>
        )
      ) : (
        <>
          <p className="text-sm text-muted">{t("untrainedIntro")}</p>
          {waiting.length === 0 ? (
            <EmptyState>{t("allInTraining")}</EmptyState>
          ) : (
            <Table head={[t("col.employee"), t("col.email"), t("col.account")]}>
              {waiting.map((r) => (
                <tr key={r.member_id}>
                  <td className="px-4 py-3">
                    <div className="font-semibold">{r.employee_name}</div>
                    {r.employee_no ? (
                      <div className="font-latin text-xs text-muted" dir="ltr">
                        {r.employee_no}
                      </div>
                    ) : null}
                  </td>
                  <td className="px-4 py-3 font-latin" dir="ltr">
                    {r.employee_email}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge
                      status={r.registered ? "active" : "pending"}
                      label={r.registered ? t("hasAccount") : t("noAccount")}
                    />
                  </td>
                </tr>
              ))}
            </Table>
          )}
          <div className="flex flex-col gap-2 rounded-xl border border-line bg-white p-4">
            <p className="text-sm">{t("requestIntro")}</p>
            <div>
              <Link href="/corporate#quote" className={buttonStyles.primary}>
                {t("requestQuote")}
              </Link>
            </div>
          </div>
        </>
      )}
    </>
  );
}
