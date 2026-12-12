import Image from "next/image";
import type { Locale } from "@/i18n/routing";
import { getFormatter, getTranslations } from "@/lib/runtime/intl-server";
import { pick } from "@/lib/i18n/pick";
import type { Tables } from "@/lib/supabase/database.types";

// Only the receipt itself is printed: the portal header, menus and buttons are hidden.
const PRINT_CSS = `@media print {
  @page { size: A4; margin: 14mm; }
  body * { visibility: hidden !important; }
  #receipt, #receipt * { visibility: visible !important; }
  #receipt { position: absolute; inset: 0 auto auto 0; width: 100%; border: 0 !important; box-shadow: none !important; }
}`;

/** The trainee's account number on receipts: the start of the account id, upper case. */
export const accountNo = (id: string) => id.replace(/-/g, "").slice(0, 10).toUpperCase();

type Setting = { value_ar: string | null; value_en: string | null };

/** The printable receipt: logo, company and contact details, and the snapshot taken at issue time. */
export async function ReceiptDocument({
  receipt: r,
  settings,
  locale: l,
  fallbackNote,
  replacesNo,
}: {
  receipt: Tables<"payment_receipts">;
  settings: Map<string, Setting>;
  locale: Locale;
  /** The payment's note, for receipts issued before receipts kept their own copy. */
  fallbackNote?: string | null;
  /** Number of the voided receipt this one corrects. */
  replacesNo?: string | null;
}) {
  const [t, meta, pm, format] = await Promise.all([
    getTranslations("Registrar"),
    getTranslations("Meta"),
    getTranslations("Payments.methods"),
    getFormatter(),
  ]);
  const value = (key: string) => {
    const row = settings.get(key);
    return row ? pick(row, "value", l) : null;
  };
  const contacts = [value("contact.phone"), value("contact.email")].filter(Boolean) as string[];
  const address = value("contact.address");
  const money = (n: number | null) =>
    n == null
      ? "—"
      : format.number(Number(n), {
          style: "currency",
          currency: "LYD",
          minimumFractionDigits: 0,
          maximumFractionDigits: 2,
        });
  const date = (d: string) => format.dateTime(new Date(d), { dateStyle: "long" });
  const voided = r.status === "voided";

  const rows: [string, React.ReactNode][] = [
    [t("receipt.trainee"), pick(r, "trainee_name", l) ?? "—"],
    [
      t("receipt.account"),
      <bdi key="a" dir="ltr" className="font-latin">
        {accountNo(r.trainee_id)}
      </bdi>,
    ],
    [t("receipt.course"), pick(r, "course_title", l)],
    [
      t("receipt.group"),
      <bdi key="g" dir="ltr">
        {r.group_code}
      </bdi>,
    ],
    [
      t("receipt.totalDue"),
      <bdi key="d" dir="ltr">
        {money(r.amount_due_lyd)}
      </bdi>,
    ],
    [
      t("receipt.paid"),
      <bdi key="p" dir="ltr" className="font-bold">
        {money(r.amount_paid_lyd)}
      </bdi>,
    ],
    [
      t("receipt.totalPaid"),
      <bdi key="tp" dir="ltr">
        {money(r.total_paid_lyd)}
      </bdi>,
    ],
    [
      t("receipt.balance"),
      <bdi key="b" dir="ltr">
        {money(r.balance_lyd)}
      </bdi>,
    ],
    [t("receipt.method"), pm(r.method as "cash")],
    [
      t("receipt.reference"),
      r.reference ? (
        <bdi key="r" dir="ltr">
          {r.reference}
        </bdi>
      ) : (
        "—"
      ),
    ],
    [t("receipt.paidOn"), r.paid_on ? date(r.paid_on) : "—"],
    [t("receipt.issuedBy"), pick(r, "issued_by_name", l) ?? "—"],
  ];
  const notes = r.notes ?? fallbackNote ?? null;

  return (
    <>
      <style>{PRINT_CSS}</style>
      <article
        id="receipt"
        className="relative mx-auto flex w-full max-w-3xl flex-col gap-6 overflow-hidden rounded-xl border border-line bg-white p-8 text-ink"
      >
        {voided ? (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 flex items-center justify-center text-7xl font-bold text-danger opacity-15 [transform:rotate(-20deg)]"
          >
            {t("receipts.status.voided")}
          </span>
        ) : null}
        <header className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-brand pb-4 print:flex-nowrap">
          <div className="flex items-center gap-3">
            <Image
              src={`${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/brand/logo-mark.png`}
              alt={meta("siteName")}
              width={88}
              height={60}
              className="h-14 w-auto"
            />
            <div className="flex flex-col">
              <span className="text-lg font-bold text-brand">{meta("siteName")}</span>
              <span className="text-xs text-muted">{meta("companyName")}</span>
              {contacts.length > 0 ? (
                <span dir="ltr" className="text-xs text-muted">
                  {contacts.join(" · ")}
                </span>
              ) : null}
              {address ? <span className="text-xs text-muted">{address}</span> : null}
            </div>
          </div>
          <div className="flex flex-col items-end gap-1 text-sm">
            <span className="text-xl font-bold text-brand">{t("receipt.title")}</span>
            <span>
              {t("receipt.number")}:{" "}
              <bdi dir="ltr" className="font-latin font-semibold">
                {r.receipt_no}
              </bdi>
            </span>
            <span>
              {t("receipt.date")}: {date(r.issued_at)}
            </span>
          </div>
        </header>

        <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
          {rows.map(([label, v]) => (
            <div key={label} className="flex flex-col border-b border-line pb-2">
              <dt className="text-xs text-muted">{label}</dt>
              <dd className="text-base">{v}</dd>
            </div>
          ))}
        </dl>

        {notes ? (
          <div className="flex flex-col gap-1 text-sm">
            <span className="text-xs text-muted">{t("receipt.notes")}</span>
            <p className="whitespace-pre-line">{notes}</p>
          </div>
        ) : null}
        {replacesNo ? (
          <p className="text-sm text-muted">
            {t("receipt.replaces")}{" "}
            <bdi dir="ltr" className="font-latin">
              {replacesNo}
            </bdi>
          </p>
        ) : null}

        {voided ? (
          <p className="rounded-lg bg-danger-light p-3 text-sm text-danger">
            {t("receipts.voidedOn", { date: r.voided_at ? date(r.voided_at) : "—" })} {r.void_reason}
          </p>
        ) : null}

        <footer className="flex flex-wrap items-end justify-between gap-6 pt-6 text-sm">
          <p className="max-w-sm text-xs text-muted">{t("receipt.footer")}</p>
          <div className="flex min-w-48 flex-col items-center gap-1">
            <span className="w-full border-b border-ink" />
            <span className="text-xs text-muted">{t("receipt.signature")}</span>
          </div>
        </footer>
      </article>
    </>
  );
}
