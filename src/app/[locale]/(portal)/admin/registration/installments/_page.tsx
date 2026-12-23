import type { PageProps } from "@/lib/runtime/types";
import type { Locale } from "@/i18n/routing";
import { getFormatter, getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { Link } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/server";
import { personName } from "@/lib/admin/ops-queries";
import { pick } from "@/lib/i18n/pick";
import { requestTime } from "@/lib/trainer/stats";
import { AdminHeader, Table } from "@/components/admin/ui";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { buttonStyles } from "@/components/ui/button";
import { InstallmentPlanForm } from "@/components/registrar/forms";

const uuid = /^[0-9a-f-]{36}$/i;

/** Overdue installments (arrears), and the installment plan of one enrollment (`?enrollment=`). */
export default async function Page({
  params,
  searchParams,
}: PageProps<"/[locale]/admin/registration/installments">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const l = locale as Locale;
  const sp = await searchParams;
  const one = typeof sp.enrollment === "string" && uuid.test(sp.enrollment) ? sp.enrollment : null;
  const supabase = await createClient();
  const [t, format] = await Promise.all([getTranslations("Registrar"), getFormatter()]);
  const money = (n: number | null) =>
    n == null
      ? "—"
      : format.number(Number(n), {
          style: "currency",
          currency: "LYD",
          minimumFractionDigits: 0,
          maximumFractionDigits: 2,
        });
  const day = (d: string) => format.dateTime(new Date(`${d}T00:00:00`), { dateStyle: "medium" });
  const today = new Date(requestTime() + 2 * 3600_000).toISOString().slice(0, 10);
  const ENROLLMENT =
    "id, status, user_id, amount_due_lyd, profiles(full_name_ar, full_name_en), course_groups(code, courses(title_ar, title_en))" as const;

  if (one) {
    const [enr, plan] = await Promise.all([
      supabase.from("enrollments").select(ENROLLMENT).eq("id", one).maybeSingle(),
      supabase.from("installment_status").select("*").eq("enrollment_id", one).order("seq"),
    ]);
    const e = enr.data;
    const who = e ? (personName(e.profiles, l) ?? "") : "";
    const rows = plan.data ?? [];
    return (
      <>
        <AdminHeader title={t("installments.title")} />
        <Link href="/admin/registration/installments" className="w-fit text-sm">
          ← {t("installments.back")}
        </Link>
        {!e ? (
          <EmptyState>{t("installments.pickHint")}</EmptyState>
        ) : (
          <Card>
            <h2 className="text-lg font-semibold">{t("installments.planFor", { name: who })}</h2>
            <p className="text-sm text-muted">
              {pick(e.course_groups?.courses ?? {}, "title", l)} ·{" "}
              <bdi dir="ltr">{e.course_groups?.code}</bdi> · {t("installments.fee")}:{" "}
              <bdi dir="ltr">{money(e.amount_due_lyd)}</bdi>
            </p>
            {plan.error ? <EmptyState>{t("loadError")}</EmptyState> : null}
            {rows.length === 0 ? (
              <p className="mt-3 text-sm">{t("installments.noPlan")}</p>
            ) : (
              <div className="mt-3">
                <h3 className="mb-2 text-sm font-semibold">{t("installments.current")}</h3>
                <Table
                  head={[
                    t("installments.installment"),
                    t("installments.amount"),
                    t("installments.due"),
                    t("installments.remaining"),
                    t("installments.status"),
                  ]}
                >
                  {rows.map((r) => (
                    <tr key={r.id}>
                      <td className="px-4 py-3">{t("installments.n", { seq: r.seq, total: rows.length })}</td>
                      <td className="px-4 py-3">
                        <bdi dir="ltr">{money(r.amount_lyd)}</bdi>
                      </td>
                      <td className="px-4 py-3">{day(r.due_on)}</td>
                      <td className="px-4 py-3">
                        <bdi dir="ltr">{money(r.remaining_lyd)}</bdi>
                      </td>
                      <td className="px-4 py-3">
                        <span className={r.status === "overdue" ? "font-semibold text-danger" : ""}>
                          {t(`installments.${r.status}`)}
                        </span>
                      </td>
                    </tr>
                  ))}
                </Table>
              </div>
            )}
            {e.amount_due_lyd == null ? (
              <p className="mt-4 text-sm">{t("installments.feeNotSet")}</p>
            ) : e.status === "cancelled" ? null : (
              <div className="mt-4">
                <InstallmentPlanForm enrollmentId={e.id} today={today} />
              </div>
            )}
          </Card>
        )}
      </>
    );
  }

  const res = await supabase
    .from("overdue_installments")
    .select("*")
    .order("days_late", { ascending: false })
    .limit(200);
  const rows = res.data ?? [];
  const ids = [...new Set(rows.map((r) => r.enrollment_id))];
  const details = ids.length
    ? ((await supabase.from("enrollments").select(ENROLLMENT).in("id", ids)).data ?? [])
    : [];
  const byId = new Map(details.map((d) => [d.id, d]));
  return (
    <>
      <AdminHeader title={t("installments.title")} />
      <p className="max-w-3xl text-sm text-muted">{t("installments.intro")}</p>
      <h2 className="text-lg font-semibold">{t("installments.arrears")}</h2>
      {res.error ? <EmptyState>{t("loadError")}</EmptyState> : null}
      {rows.length === 0 && !res.error ? (
        <EmptyState>{t("installments.noArrears")}</EmptyState>
      ) : (
        <Table
          head={[
            t("installments.trainee"),
            t("installments.course"),
            t("installments.installment"),
            t("installments.remaining"),
            t("installments.due"),
            t("installments.daysLate"),
            "",
          ]}
        >
          {rows.map((r) => {
            const en = byId.get(r.enrollment_id);
            return (
              <tr key={r.id} className="align-top">
                <td className="px-4 py-3 font-semibold">
                  {en ? (personName(en.profiles, l) ?? "—") : "—"}
                </td>
                <td className="px-4 py-3">
                  {pick(en?.course_groups?.courses ?? {}, "title", l)}
                  <div className="text-xs text-muted">
                    <bdi dir="ltr">{en?.course_groups?.code}</bdi>
                  </div>
                </td>
                <td className="px-4 py-3">
                  <Link href={`/admin/registration/installments?enrollment=${r.enrollment_id}`}>
                    <bdi dir="ltr">#{r.seq}</bdi>
                  </Link>
                </td>
                <td className="px-4 py-3">
                  <bdi dir="ltr">{money(r.remaining_lyd)}</bdi>
                </td>
                <td className="px-4 py-3">{day(r.due_on)}</td>
                <td className="px-4 py-3">
                  <bdi dir="ltr">{r.days_late}</bdi>
                </td>
                <td className="px-4 py-3">
                  <Link
                    href={`/admin/registration/payments?enrollment=${r.enrollment_id}`}
                    className={`${buttonStyles.secondary} min-h-9 px-3 text-sm whitespace-nowrap no-underline`}
                  >
                    {t("installments.record")}
                  </Link>
                </td>
              </tr>
            );
          })}
        </Table>
      )}
    </>
  );
}
