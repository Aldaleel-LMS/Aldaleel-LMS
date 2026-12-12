import type { PageProps } from "@/lib/runtime/types";
import type { Locale } from "@/i18n/routing";
import { getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { Link } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth/dal";
import { getPublicSettings } from "@/lib/catalog/queries";
import { Alert } from "@/components/ui/alert";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PrintButtons } from "@/components/registrar/print-buttons";
import { CorrectPaymentForm, VoidReceiptForm } from "@/components/registrar/forms";
import { requestTime } from "@/lib/trainer/stats";
import { ReceiptDocument } from "@/components/registrar/receipt-document";

export default async function Page({
  params,
  searchParams,
}: PageProps<"/[locale]/admin/registration/receipts/view">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const l = locale as Locale;
  const sp = await searchParams;
  const id = typeof sp.id === "string" ? sp.id : "";
  const supabase = await createClient();
  const [t, settings, user] = await Promise.all([
    getTranslations("Registrar"),
    getPublicSettings(),
    getCurrentUser(),
  ]);
  const { data: r } = id
    ? await supabase.from("payment_receipts").select("*").eq("id", id).maybeSingle()
    : { data: null };
  if (!r) {
    return <EmptyState>{t("receipts.notFound")}</EmptyState>;
  }
  const isAdmin = user?.roles.includes("admin") ?? false;
  const voided = r.status === "voided";
  const [payRes, replacesRes, replacedByRes] = await Promise.all([
    supabase.from("payments").select("payer_note").eq("id", r.payment_id).maybeSingle(),
    r.replaces_receipt_id
      ? supabase.from("payment_receipts").select("receipt_no").eq("id", r.replaces_receipt_id).maybeSingle()
      : Promise.resolve({ data: null }),
    supabase.from("payment_receipts").select("id, receipt_no").eq("replaces_receipt_id", r.id).maybeSingle(),
  ]);
  const replacedBy = replacedByRes.data;
  // Libya is UTC+2 all year.
  const today = new Date(requestTime() + 2 * 3600_000).toISOString().slice(0, 10);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link href="/admin/registration/receipts" className="text-sm">
          ← {t("receipts.back")}
        </Link>
        <PrintButtons fileName={r.receipt_no} />
      </div>
      {sp.issued ? <Alert tone="success">{t("receipts.issued")}</Alert> : null}

      {replacedBy ? (
        <Alert tone="info">
          {t("receipts.replacedBy")}{" "}
          <Link href={`/admin/registration/receipts/view?id=${replacedBy.id}`}>
            <bdi dir="ltr">{replacedBy.receipt_no}</bdi>
          </Link>
        </Alert>
      ) : null}

      <ReceiptDocument
        receipt={r}
        settings={settings}
        locale={l}
        fallbackNote={payRes.data?.payer_note}
        replacesNo={replacesRes.data?.receipt_no}
      />

      {isAdmin && !voided ? (
        <Card className="flex flex-col gap-3 print:hidden">
          <h2 className="text-lg font-bold text-brand">{t("receipts.voidTitle")}</h2>
          <p className="text-sm text-muted">{t("receipts.voidIntro")}</p>
          <VoidReceiptForm receiptId={r.id} />
        </Card>
      ) : null}
      {isAdmin && !voided ? (
        <Card className="flex flex-col gap-3 print:hidden">
          <h2 className="text-lg font-bold text-brand">{t("receipts.correctTitle")}</h2>
          <p className="text-sm text-muted">{t("receipts.correctIntro")}</p>
          <CorrectPaymentForm
            receiptId={r.id}
            today={today}
            defaults={{ amount: Number(r.amount_paid_lyd), method: r.method, paidOn: r.paid_on }}
          />
        </Card>
      ) : null}
    </>
  );
}
