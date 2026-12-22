import type { PageProps } from "@/lib/runtime/types";
import type { Locale } from "@/i18n/routing";
import { getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { Link } from "@/i18n/navigation";
import { requireUser } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { getPublicSettings } from "@/lib/catalog/queries";
import { EmptyState } from "@/components/ui/empty-state";
import { PrintButtons } from "@/components/registrar/print-buttons";
import { ReceiptDocument } from "@/components/registrar/receipt-document";
import { qrSvg } from "@/lib/certificates/qr";
import { publicEnv } from "@/lib/env";
import { receiptUrl } from "@/lib/registrar/share";

/** A trainee's own receipt. The database returns only receipts that belong to the signed-in trainee. */
export default async function Page({ params, searchParams }: PageProps<"/[locale]/learn/receipts/view">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const l = locale as Locale;
  const sp = await searchParams;
  const id = typeof sp.id === "string" ? sp.id : "";
  const user = await requireUser(l, `/${locale}/learn/receipts/view?id=${id}`);
  const supabase = await createClient();
  const [t, lt, settings] = await Promise.all([
    getTranslations("Registrar"),
    getTranslations("Learn"),
    getPublicSettings(),
  ]);
  const { data: r } = id
    ? await supabase.from("payment_receipts").select("*").eq("id", id).eq("trainee_id", user.id).maybeSingle()
    : { data: null };
  if (!r) return <EmptyState>{t("receipts.notFound")}</EmptyState>;
  const [{ data: enrollment }, { data: replaces }] = await Promise.all([
    supabase.from("enrollments").select("status").eq("id", r.enrollment_id).maybeSingle(),
    r.replaces_receipt_id
      ? supabase.from("payment_receipts").select("receipt_no").eq("id", r.replaces_receipt_id).maybeSingle()
      : Promise.resolve({ data: null }),
  ]);
  const admits = r.status === "valid" && ["confirmed", "completed"].includes(enrollment?.status ?? "");
  const qr = await qrSvg(receiptUrl(publicEnv.NEXT_PUBLIC_SITE_URL, l, r.verification_code));

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link href={`/learn/enrollments/view?id=${r.enrollment_id}`} className="text-sm">
          ← {lt("backToEnrollment")}
        </Link>
        <PrintButtons fileName={r.receipt_no} />
      </div>
      <ReceiptDocument
        receipt={r}
        settings={settings}
        locale={l}
        replacesNo={replaces?.receipt_no}
        admits={admits}
        qr={qr}
      />
    </>
  );
}
