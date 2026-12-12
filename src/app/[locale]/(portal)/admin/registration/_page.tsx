import type { PageProps } from "@/lib/runtime/types";
import type { Metadata } from "next";
import type { Locale } from "@/i18n/routing";
import { getFormatter, getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { Link } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/server";
import { displayName, requireUser } from "@/lib/auth/dal";
import { StatRow } from "@/components/trainer/stat-row";
import { QuickActions } from "@/components/permissions/permission-views";
import { REGISTRAR_SECTIONS } from "@/lib/permissions/sections";
import { Alert } from "@/components/ui/alert";
import { buttonStyles } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Table } from "@/components/admin/ui";
import { CourseName } from "@/components/content/course-logo";
import { GroupState } from "@/components/registrar/pay-status";
import { pick } from "@/lib/i18n/pick";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/admin/registration">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Portal" });
  return { title: t("registrar") };
}

type Row = {
  title_ar: string;
  title_en: string;
  code?: string;
  capacity?: number;
  state?: "open" | "full" | "closed";
  enrollments: number;
  collected: number;
  remaining: number;
};
type Dash = Record<
  | "new_requests"
  | "pending_enrollments"
  | "new_accounts"
  | "accepted"
  | "rejected"
  | "trainees_enrolled"
  | "payments_recorded"
  | "payments_pending"
  | "receipts_issued"
  | "receipts_voided"
  | "total_trainees"
  | "new_trainees"
  | "total_enrollments"
  | "total_due"
  | "total_collected"
  | "total_remaining"
  | "payments_full"
  | "payments_partial"
  | "payments_unpaid"
  | "fee_not_set",
  number
> & { by_course: Row[]; by_group: Row[] };

export default async function Page({ params }: PageProps<"/[locale]/admin/registration">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const l = locale as Locale;
  const user = await requireUser(l, `/${locale}/admin/registration`);
  const supabase = await createClient();
  const [t, p, format, dash] = await Promise.all([
    getTranslations("Registrar"),
    getTranslations("Portal"),
    getFormatter(),
    supabase.rpc("registrar_dashboard"),
  ]);
  const c = (dash.data ?? null) as Dash | null;
  const name = displayName(user, l);
  const n = (k: keyof Omit<Dash, "by_course" | "by_group">) => (c ? Number(c[k]) : null);
  const money = (k: keyof Omit<Dash, "by_course" | "by_group">) =>
    c ? format.number(Number(c[k]), { style: "currency", currency: "LYD", maximumFractionDigits: 0 }) : null;
  const lyd = (v: number) =>
    format.number(Number(v), { style: "currency", currency: "LYD", maximumFractionDigits: 0 });

  return (
    <>
      <div>
        <span className="text-sm text-muted">{p("registrar")}</span>
        <h1 className="text-2xl font-bold text-brand">
          {name ? p("welcome", { name }) : p("welcomeNoName")}
        </h1>
      </div>

      <QuickActions sections={REGISTRAR_SECTIONS} detailsHref="/admin/permissions" detailsLabel="seeAll" />

      {dash.error ? <Alert tone="error">{t("loadError")}</Alert> : null}

      <section aria-labelledby="people" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="people" className="text-lg font-bold text-brand">
            {t("dash.people")}
          </h2>
          <Link
            href="/admin/registration/trainees#new-trainee"
            className={`${buttonStyles.secondary} no-underline`}
          >
            {t("trainees.newTitle")}
          </Link>
        </div>
        <StatRow
          items={[
            { label: t("stat.totalTrainees"), value: n("total_trainees") },
            { label: t("stat.totalEnrollments"), value: n("total_enrollments") },
            { label: t("stat.newTrainees"), value: n("new_trainees") },
            { label: t("stat.traineesEnrolled"), value: n("trainees_enrolled") },
          ]}
        />
      </section>

      <section aria-labelledby="money" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="money" className="text-lg font-bold text-brand">
            {t("dash.money")}
          </h2>
          <Link href="/admin/registration/payments" className={`${buttonStyles.primary} no-underline`}>
            {t("payments.record")}
          </Link>
        </div>
        <StatRow
          items={[
            { label: t("stat.totalDue"), value: money("total_due") },
            { label: t("stat.totalCollected"), value: money("total_collected") },
            { label: t("stat.totalRemaining"), value: money("total_remaining") },
            { label: t("stat.receiptsIssued"), value: n("receipts_issued") },
          ]}
        />
        <StatRow
          items={[
            { label: t("stat.paymentsFull"), value: n("payments_full") },
            { label: t("stat.paymentsPartial"), value: n("payments_partial") },
            { label: t("stat.paymentsUnpaid"), value: n("payments_unpaid") },
            { label: t("stat.paymentsPending"), value: n("payments_pending") },
          ]}
        />
        {c && c.fee_not_set > 0 ? (
          <Alert tone="info">{t("dash.feeNotSet", { count: c.fee_not_set })}</Alert>
        ) : null}
      </section>

      <section aria-labelledby="req" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="req" className="text-lg font-bold text-brand">
            {t("dash.requests")}
          </h2>
          <Link href="/admin/registration/requests" className={`${buttonStyles.secondary} no-underline`}>
            {t("dash.openRequests")}
          </Link>
        </div>
        <StatRow
          items={[
            { label: t("stat.newRequests"), value: n("new_requests") },
            { label: t("stat.pendingEnrollments"), value: n("pending_enrollments") },
            { label: t("stat.newAccounts"), value: n("new_accounts") },
            { label: t("stat.rejected"), value: n("rejected") },
          ]}
        />
      </section>

      <section aria-labelledby="by-course" className="flex flex-col gap-3">
        <h2 id="by-course" className="text-lg font-bold text-brand">
          {t("dash.byCourse")}
        </h2>
        {c && c.by_course.length > 0 ? (
          <Table
            head={[
              t("receipt.course"),
              t("dash.enrollments"),
              t("stat.totalCollected"),
              t("stat.totalRemaining"),
            ]}
          >
            {c.by_course.map((r) => (
              <tr key={r.title_ar}>
                <td className="px-4 py-3">
                  <CourseName title={pick(r, "title", l)} />
                </td>
                <td className="px-4 py-3 font-latin">{r.enrollments}</td>
                <td className="px-4 py-3">
                  <bdi dir="ltr">{lyd(r.collected)}</bdi>
                </td>
                <td className="px-4 py-3">
                  <bdi dir="ltr">{lyd(r.remaining)}</bdi>
                </td>
              </tr>
            ))}
          </Table>
        ) : (
          <EmptyState>{t("dash.noEnrollments")}</EmptyState>
        )}
      </section>

      <section aria-labelledby="by-group" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="by-group" className="text-lg font-bold text-brand">
            {t("dash.byGroup")}
          </h2>
          <Link href="/admin/registration/groups" className="text-sm">
            {t("groups.title")}
          </Link>
        </div>
        {c && c.by_group.length > 0 ? (
          <Table
            head={[
              t("fields.groupCode"),
              t("receipt.course"),
              t("dash.enrollments"),
              t("groups.state"),
              t("stat.totalCollected"),
              t("stat.totalRemaining"),
            ]}
          >
            {c.by_group.map((r) => (
              <tr key={r.code}>
                <td className="px-4 py-3 whitespace-nowrap">
                  <bdi dir="ltr">{r.code}</bdi>
                </td>
                <td className="px-4 py-3">{pick(r, "title", l)}</td>
                <td className="px-4 py-3 font-latin">
                  {r.enrollments} / {r.capacity}
                </td>
                <td className="px-4 py-3">{r.state ? <GroupState state={r.state} /> : null}</td>
                <td className="px-4 py-3">
                  <bdi dir="ltr">{lyd(r.collected)}</bdi>
                </td>
                <td className="px-4 py-3">
                  <bdi dir="ltr">{lyd(r.remaining)}</bdi>
                </td>
              </tr>
            ))}
          </Table>
        ) : (
          <EmptyState>{t("dash.noEnrollments")}</EmptyState>
        )}
      </section>
      <p className="text-sm text-muted">{t("dash.note")}</p>
    </>
  );
}
