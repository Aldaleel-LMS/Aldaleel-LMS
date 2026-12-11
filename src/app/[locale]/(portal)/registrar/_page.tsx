import type { PageProps } from "@/lib/runtime/types";
import type { Metadata } from "next";
import type { Locale } from "@/i18n/routing";
import { getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { Link } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/server";
import { displayName, requireUser } from "@/lib/auth/dal";
import { StatRow } from "@/components/trainer/stat-row";
import { OverviewSwitch, QuickActions, SectionCards } from "@/components/permissions/permission-views";
import { REGISTRAR_SECTIONS } from "@/lib/permissions/sections";
import { Alert } from "@/components/ui/alert";
import { buttonStyles } from "@/components/ui/button";

export async function generateMetadata({ params }: PageProps<"/[locale]/registrar">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Portal" });
  return { title: t("registrar") };
}

type Counts = Record<
  | "new_requests"
  | "pending_enrollments"
  | "new_accounts"
  | "accepted"
  | "rejected"
  | "trainees_enrolled"
  | "payments_recorded"
  | "payments_pending"
  | "receipts_issued"
  | "receipts_voided",
  number
>;

export default async function Page({ params, searchParams }: PageProps<"/[locale]/registrar">) {
  const { locale } = await params;
  const showPermissions = (await searchParams).view === "permissions";
  setRequestLocale(locale as Locale);
  const l = locale as Locale;
  const user = await requireUser(l, `/${locale}/registrar`);
  const supabase = await createClient();
  const [t, p, pm, dash] = await Promise.all([
    getTranslations("Registrar"),
    getTranslations("Portal"),
    getTranslations("Permissions"),
    supabase.rpc("registrar_dashboard"),
  ]);
  const c = (dash.data ?? null) as Counts | null;
  const name = displayName(user, l);
  const n = (k: keyof Counts) => (c ? c[k] : null);

  return (
    <>
      <div>
        <span className="text-sm text-muted">{p("registrar")}</span>
        <h1 className="text-2xl font-bold text-brand">
          {name ? p("welcome", { name }) : p("welcomeNoName")}
        </h1>
      </div>

      <OverviewSwitch base="/registrar" showPermissions={showPermissions} mainLabel="viewMainRegistrar" />

      {showPermissions ? (
        <>
          <QuickActions
            sections={REGISTRAR_SECTIONS}
            detailsHref="/registrar?view=permissions"
            detailsLabel="seeAll"
          />
          <SectionCards sections={REGISTRAR_SECTIONS} scope="registrar" />
          <Alert tone="info">
            {pm("registrarNever")} {pm("contactAdmin")}
          </Alert>
        </>
      ) : (
        <>
          {dash.error ? <Alert tone="error">{t("loadError")}</Alert> : null}
          <section aria-labelledby="req" className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 id="req" className="text-lg font-bold text-brand">
                {t("dash.requests")}
              </h2>
              <Link href="/registrar/requests" className={`${buttonStyles.secondary} no-underline`}>
                {t("dash.openRequests")}
              </Link>
            </div>
            <StatRow
              items={[
                { label: t("stat.newRequests"), value: n("new_requests") },
                { label: t("stat.pendingEnrollments"), value: n("pending_enrollments") },
                { label: t("stat.newAccounts"), value: n("new_accounts") },
                { label: t("stat.accepted"), value: n("accepted") },
              ]}
            />
            <StatRow items={[{ label: t("stat.rejected"), value: n("rejected") }]} />
          </section>
          <section aria-labelledby="money" className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 id="money" className="text-lg font-bold text-brand">
                {t("dash.trainees")}
              </h2>
              <Link href="/registrar/payments" className={`${buttonStyles.primary} no-underline`}>
                {t("payments.record")}
              </Link>
            </div>
            <StatRow
              items={[
                { label: t("stat.traineesEnrolled"), value: n("trainees_enrolled") },
                { label: t("stat.paymentsRecorded"), value: n("payments_recorded") },
                { label: t("stat.paymentsPending"), value: n("payments_pending") },
                { label: t("stat.receiptsIssued"), value: n("receipts_issued") },
              ]}
            />
          </section>
          <p className="text-sm text-muted">{t("dash.note")}</p>
        </>
      )}
    </>
  );
}
