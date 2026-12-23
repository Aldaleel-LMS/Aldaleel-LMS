import type { PageProps } from "@/lib/runtime/types";
import type { Metadata } from "next";
import type { Locale } from "@/i18n/routing";
import { getFormatter, getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { Link } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/server";
import { displayName, requireUser } from "@/lib/auth/dal";
import { StatRow } from "@/components/trainer/stat-row";
import { Alert } from "@/components/ui/alert";
import { buttonStyles } from "@/components/ui/button";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/admin/registration">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Portal" });
  return { title: t("registrar") };
}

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
  | "total_fees"
  | "total_collected"
  | "total_remaining"
  | "payments_full"
  | "payments_partial"
  | "payments_unpaid"
  | "fee_not_set",
  number
>;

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
  const n = (k: keyof Dash) => (c ? Number(c[k]) : null);
  const money = (k: keyof Dash) =>
    c ? format.number(Number(c[k]), { style: "currency", currency: "LYD", maximumFractionDigits: 0 }) : null;

  return (
    <>
      <div>
        <span className="text-sm text-muted">{p("registrar")}</span>
        <h1 className="text-2xl font-bold text-brand">
          {name ? p("welcome", { name }) : p("welcomeNoName")}
        </h1>
      </div>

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
            { label: t("stat.totalFees"), value: money("total_fees") },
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

      <p className="text-sm text-muted">{t("dash.note")}</p>
    </>
  );
}
