import type { PageProps } from "@/lib/runtime/types";
import type { Metadata } from "next";
import type { Locale } from "@/i18n/routing";
import { getFormatter, getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { Link } from "@/i18n/navigation";
import { hasAnyRole, requireUser } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { pick } from "@/lib/i18n/pick";
import { NoAccess } from "@/components/portal/no-access";
import { Table } from "@/components/admin/ui";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { buttonStyles } from "@/components/ui/button";

export async function generateMetadata({ params }: PageProps<"/[locale]/learn/receipts">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Learning" });
  return { title: t("myReceipts") };
}

/** The trainee's own receipts and the installments still to pay (RLS returns only their rows). */
export default async function Page({ params }: PageProps<"/[locale]/learn/receipts">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const l = locale as Locale;
  const user = await requireUser(l, `/${locale}/learn/receipts`);
  if (!hasAnyRole(user, ["student"])) return <NoAccess roles={user.roles} />;
  const [t, format, supabase] = await Promise.all([
    getTranslations("Learning"),
    getFormatter(),
    createClient(),
  ]);
  const [receipts, plan] = await Promise.all([
    supabase
      .from("payment_receipts")
      .select(
        "id, receipt_no, course_title_ar, course_title_en, amount_paid_lyd, balance_lyd, paid_on, status, issued_at",
      )
      .eq("trainee_id", user.id)
      .order("issued_at", { ascending: false }),
    supabase
      .from("installment_status")
      .select("*")
      .eq("user_id", user.id)
      .neq("status", "paid")
      .order("due_on"),
  ]);
  const money = (n: number | null) =>
    n == null
      ? "—"
      : format.number(Number(n), { style: "currency", currency: "LYD", maximumFractionDigits: 2 });
  const day = (d: string) => format.dateTime(new Date(d), { dateStyle: "medium" });
  const rows = receipts.data ?? [];
  const left = plan.data ?? [];
  const totalLeft = left.reduce((s, r) => s + Number(r.remaining_lyd), 0);

  return (
    <>
      <h1 className="text-2xl font-bold text-brand">{t("myReceipts")}</h1>
      {left.length > 0 ? (
        <Card className="flex flex-col gap-3">
          <h2 className="text-lg font-bold text-brand">{t("remainingInstallments")}</h2>
          <Table head={[t("installmentNo"), t("dueOn"), t("amountLeft"), t("state")]}>
            {left.map((r) => (
              <tr key={r.id}>
                <td className="px-4 py-3 font-latin">#{r.seq}</td>
                <td className="px-4 py-3">{day(r.due_on)}</td>
                <td className="px-4 py-3">
                  <bdi dir="ltr">{money(r.remaining_lyd)}</bdi>
                </td>
                <td className="px-4 py-3">
                  <span className={r.status === "overdue" ? "font-semibold text-danger" : ""}>
                    {t(r.status === "overdue" ? "stateOverdue" : "stateUpcoming")}
                  </span>
                </td>
              </tr>
            ))}
          </Table>
          <p className="text-sm font-semibold">
            {t("totalLeft")}: <bdi dir="ltr">{money(totalLeft)}</bdi>
          </p>
        </Card>
      ) : null}
      {receipts.error ? <EmptyState>{t("receiptsError")}</EmptyState> : null}
      {rows.length === 0 && !receipts.error ? (
        <EmptyState>{t("noReceipts")}</EmptyState>
      ) : (
        <Card className="p-0">
          <Table
            head={[
              t("receiptNo"),
              t("course"),
              t("paidAmount"),
              t("balanceAfter"),
              t("date"),
              t("state"),
              "",
            ]}
          >
            {rows.map((r) => (
              <tr key={r.id} className={r.status === "valid" ? "" : "text-muted"}>
                <td className="px-4 py-3 font-latin">{r.receipt_no}</td>
                <td className="px-4 py-3">{pick(r, "course_title", l)}</td>
                <td className="px-4 py-3">
                  <bdi dir="ltr">{money(r.amount_paid_lyd)}</bdi>
                </td>
                <td className="px-4 py-3">
                  <bdi dir="ltr">{money(r.balance_lyd)}</bdi>
                </td>
                <td className="px-4 py-3">{day(r.paid_on ?? r.issued_at)}</td>
                <td className="px-4 py-3">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                      r.status === "valid" ? "bg-teal-light text-[#0E5C32]" : "bg-danger-light text-danger"
                    }`}
                  >
                    {t(r.status === "valid" ? "receiptValid" : "receiptVoid")}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <Link
                    href={`/learn/receipts/view?id=${r.id}`}
                    className={`${buttonStyles.secondary} min-h-9 px-3 text-sm whitespace-nowrap no-underline`}
                  >
                    {t("viewReceipt")}
                  </Link>
                </td>
              </tr>
            ))}
          </Table>
        </Card>
      )}
    </>
  );
}
