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
import { VoidReceiptForm } from "@/components/registrar/forms";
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

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link href="/admin/registration/receipts" className="text-sm">
          ← {t("receipts.back")}
        </Link>
        <PrintButtons fileName={r.receipt_no} />
      </div>
      {sp.issued ? <Alert tone="success">{t("receipts.issued")}</Alert> : null}

      <ReceiptDocument receipt={r} settings={settings} locale={l} />

      {isAdmin && !voided ? (
        <Card className="flex flex-col gap-3 print:hidden">
          <h2 className="text-lg font-bold text-brand">{t("receipts.voidTitle")}</h2>
          <p className="text-sm text-muted">{t("receipts.voidIntro")}</p>
          <VoidReceiptForm receiptId={r.id} />
        </Card>
      ) : null}
    </>
  );
}
