import type { PageProps } from "@/lib/runtime/types";
import type { Metadata } from "next";
import type { Locale } from "@/i18n/routing";
import { getFormatter, getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { createClient } from "@/lib/supabase/server";
import { pick } from "@/lib/i18n/pick";
import { receiptKind } from "@/lib/registrar/share";
import { TRIPOLI } from "@/lib/trainer/stats";
import { PageContainer, PageHeader } from "@/components/content/page-header";
import { Card } from "@/components/ui/card";
import { PrintButtons } from "@/components/registrar/print-buttons";
import { PRINT_CSS } from "@/components/registrar/receipt-document";

export async function generateMetadata({ params }: PageProps<"/[locale]/verify/receipt">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Verify" });
  // A receipt names a person: keep it out of search engines.
  return { title: t("receipt.title"), robots: { index: false, follow: false } };
}

/** The receipt as its holder sees it, opened from the link sent to them. No sign-in needed. */
export default async function Page({ params, searchParams }: PageProps<"/[locale]/verify/receipt">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const l = locale as Locale;
  const sp = await searchParams;
  const code = typeof sp.code === "string" ? sp.code : "";
  const [t, r, pm, meta, format] = await Promise.all([
    getTranslations("Verify"),
    getTranslations("Registrar.receipt"),
    getTranslations("Payments.methods"),
    getTranslations("Meta"),
    getFormatter(),
  ]);
  let receipt = null;
  if (code) {
    const supabase = await createClient();
    const { data } = await supabase.rpc("verify_receipt", { p_code: code });
    receipt = data?.[0] ?? null;
  }

  if (!receipt) {
    return (
      <PageContainer>
        <PageHeader title={t("receipt.title")} />
        <Card className="flex max-w-2xl flex-col gap-3 border-danger/40" data-status="not_found">
          <h2 className="text-xl font-bold text-danger">{t("receipt.notFound")}</h2>
          <p className="text-muted">{t("receipt.notFoundBody")}</p>
        </Card>
      </PageContainer>
    );
  }

  const money = (n: number | null) =>
    n == null
      ? "—"
      : format.number(Number(n), {
          style: "currency",
          currency: "LYD",
          minimumFractionDigits: 0,
          maximumFractionDigits: 2,
        });
  const date = (d: string) => format.dateTime(new Date(d), { dateStyle: "long", timeZone: TRIPOLI });
  const voided = receipt.status === "voided";
  const state = voided ? "voided" : receipt.admits ? "admitted" : "notAdmitted";
  const rows: [string, string][] = [
    [r("number"), receipt.receipt_no],
    [r("date"), date(receipt.issued_at)],
    [r("trainee"), pick(receipt, "trainee_name", l) ?? "—"],
    [r("course"), pick(receipt, "course_title", l) ?? "—"],
    [r("group"), receipt.group_code],
    [r("totalDue"), money(receipt.amount_due_lyd)],
    [r("paid"), money(receipt.amount_paid_lyd)],
    [r("totalPaid"), money(receipt.total_paid_lyd)],
    [r("balance"), money(receipt.balance_lyd)],
    [r("method"), pm(receipt.method as "cash")],
    [r("paidOn"), receipt.paid_on ? date(receipt.paid_on) : "—"],
  ];

  return (
    <PageContainer>
      <style>{PRINT_CSS}</style>
      <article
        id="receipt"
        data-status={state}
        className="mx-auto flex w-full max-w-2xl flex-col gap-5 rounded-xl border border-line bg-white p-6 text-ink"
      >
        <header className="flex flex-col gap-1 border-b-2 border-brand pb-3">
          <span className="text-sm text-muted">
            {meta("siteName")} · {meta("companyName")}
          </span>
          <h1 className="text-2xl font-bold text-brand">{r("title")}</h1>
          <span className="font-semibold">{r(`kind_${receiptKind(receipt.balance_lyd)}`)}</span>
        </header>
        <p
          className={`rounded-lg border-2 p-3 text-center text-lg font-bold ${
            voided
              ? "border-danger text-danger"
              : receipt.admits
                ? "border-teal text-[#0B6466]"
                : "border-line"
          }`}
        >
          {t(`receipt.${state}`)}
        </p>
        <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
          {rows.map(([label, value]) => (
            <div key={label} className="flex flex-col border-b border-line pb-2">
              <dt className="text-xs text-muted">{label}</dt>
              <dd>
                <bdi>{value}</bdi>
              </dd>
            </div>
          ))}
        </dl>
        <p className="text-xs text-muted">{r("footer")}</p>
      </article>
      <div className="mx-auto">
        <PrintButtons fileName={receipt.receipt_no} />
      </div>
    </PageContainer>
  );
}
