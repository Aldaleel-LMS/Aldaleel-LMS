import type { PageProps } from "@/lib/runtime/types";
import type { Metadata } from "next";
import Image from "next/image";
import type { Locale } from "@/i18n/routing";
import { getFormatter, getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { Link } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/server";
import { PrintReceipt } from "@/components/admin/print-receipt";
import { participantId } from "@/lib/admin/participant-id";
import { EmptyState } from "@/components/ui/empty-state";
import { pick } from "@/lib/i18n/pick";
import { uuid } from "@/lib/validation/common";

export async function generateMetadata({ params }: PageProps<"/[locale]/registration/receipt">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Registration" });
  return { title: t("receipt") };
}

// Only the receipt is printed, without the portal's header and menus.
const PRINT_CSS = `@media print {
  @page { size: A5; margin: 10mm; }
  body * { visibility: hidden !important; }
  #receipt, #receipt * { visibility: visible !important; }
  #receipt { position: absolute; inset: 0 0 auto 0; border: 0 !important; zoom: 0.85; }
}`;

/** The official receipt, as issued: names and amounts never change afterwards. */
export default async function ReceiptPage({ params, searchParams }: PageProps<"/[locale]/registration/receipt">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const l = locale as Locale;
  const id = uuid.safeParse((await searchParams).id);
  const [t, meta, format, supabase] = await Promise.all([
    getTranslations("Registration"),
    getTranslations("Meta"),
    getFormatter(),
    createClient(),
  ]);
  const { data: r } = id.success
    ? await supabase.from("payment_receipts").select("*").eq("id", id.data).maybeSingle()
    : { data: null };
  if (!r) return <EmptyState>{t("none")}</EmptyState>;

  const { data: trainee } = await supabase.from("profiles").select("participant_no").eq("id", r.trainee_id).maybeSingle();

  const amount = format.number(Number(r.amount_paid_lyd), { style: "currency", currency: "LYD" });
  const method = r.method === "cash" ? t("methods.cash") : r.method === "bank_transfer" ? t("methods.bank_transfer") : r.method;
  const rows: [string, string][] = [
    [t("participantNo"), participantId(trainee?.participant_no) || "—"],
    [t("trainee"), pick(r, "trainee_name", l) ?? "—"],
    [t("course"), pick(r, "course_title", l) ?? "—"],
    [t("trainer"), r.trainer_name ?? "—"],
    [t("paidOn"), r.paid_on ?? "—"],
    [t("amount"), amount],
    [t("method"), method],
  ];

  return (
    <>
      <style>{PRINT_CSS}</style>
      <div className="flex items-center justify-between gap-3 print:hidden">
        <Link href="/registration/collection">{t("back")}</Link>
        <PrintReceipt fileName={r.receipt_no} />
      </div>
      <article id="receipt" className="mx-auto w-full max-w-xl rounded-xl border border-line bg-white p-6">
        <p className="text-center">
          <span className={`inline-block rounded-full border-2 px-4 py-1 text-sm font-bold ${r.status === "valid" ? "border-brand text-brand" : "border-danger text-danger"}`}>
            {r.status === "valid" ? t("collectedStamp") : t("voided")}
          </span>
        </p>
        <header className="mt-3 flex items-center justify-between gap-4 border-b-2 border-brand pb-3">
          <p className="font-bold text-brand">{meta("companyName")}</p>
          <Image
            src={`${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/brand/logo-mark.png`}
            alt=""
            width={88}
            height={60}
            priority
            className="h-14 w-auto shrink-0"
          />
        </header>
        <h1 className="mt-4 text-center text-xl font-bold text-brand">
          {t("receiptTitle")}
          <span className="block font-latin text-sm tracking-widest" dir="ltr">RECEIPT</span>
        </h1>
        <p className="mt-2 text-center text-sm">
          {t("receiptNo")}: <bdi dir="ltr" className="font-bold">{r.receipt_no}</bdi>
        </p>
        <dl className="mt-4 divide-y divide-line">
          {rows.map(([label, value]) => (
            <div key={label} className="flex justify-between gap-4 py-2">
              <dt className="text-muted">{label}</dt>
              <dd className="font-semibold">
                <bdi>{value}</bdi>
              </dd>
            </div>
          ))}
        </dl>
        <div className="mt-4 rounded-lg bg-brand-light p-4 text-center">
          <p className="text-2xl font-bold text-brand">
            <bdi>{amount}</bdi>
          </p>
          <p className="text-sm">{t("totalReceived")}</p>
        </div>
        <div className="mt-6 flex items-end justify-between gap-6 text-center text-sm">
          <div className="flex-1">
            <div className="h-14 border-b border-ink" />
            <p className="mt-1">{t("officerSignature")}</p>
          </div>
          <div>
            <div className="mx-auto size-24 rounded-full border-2 border-dashed border-line" />
            <p className="mt-1">{t("companyStamp")}</p>
          </div>
        </div>
        <p className="mt-4 text-center text-xs text-muted">{t("footer")}</p>
      </article>
    </>
  );
}
