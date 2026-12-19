import type { PageProps } from "@/lib/runtime/types";
import type { Locale } from "@/i18n/routing";
import { getFormatter, getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { Link } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/server";
import { personName } from "@/lib/admin/ops-queries";
import { pick } from "@/lib/i18n/pick";
import { balancesFor, registrarGroups } from "@/lib/registrar/queries";
import { requestTime } from "@/lib/trainer/stats";
import { isAdmin } from "@/lib/auth/dal";
import { listHref, scopedCourse } from "@/lib/admin/course-scope";
import { ReviewPaymentForm } from "@/components/admin/operations-forms";
import { StaffAlerts } from "@/components/portal/staff-alerts";
import { PaymentProofLink } from "@/components/admin/payment-proof-link";
import { AdminHeader, StatusBadge, Table } from "@/components/admin/ui";
import { Card } from "@/components/ui/card";
import { Alert } from "@/components/ui/alert";
import { EmptyState } from "@/components/ui/empty-state";
import { buttonStyles } from "@/components/ui/button";
import { CourseName } from "@/components/content/course-logo";
import { ConfirmPaymentForm, DirectPaymentForm, PaymentForm } from "@/components/registrar/forms";
import { PayStatus } from "@/components/registrar/pay-status";

const ENROLLMENT_SELECT =
  "id, status, user_id, profiles(full_name_ar, full_name_en, phone), course_groups(code, courses(title_ar, title_en))" as const;

export default async function Page({
  params,
  searchParams,
}: PageProps<"/[locale]/admin/registration/payments">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const l = locale as Locale;
  const sp = await searchParams;
  // A course page shows this same screen as its Payments tab (`?course=`), limited to that course.
  const courseId = scopedCourse(sp);
  const embedded = Boolean(courseId) && sp.embed === "1";
  const one = typeof sp.enrollment === "string" ? sp.enrollment : null;
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 100) : "";
  const supabase = await createClient();
  const admin = await isAdmin();
  const courseGroups = courseId
    ? ((await supabase.from("course_groups").select("id, code").eq("course_id", courseId)).data ?? [])
    : null;
  const groupIds = new Set((courseGroups ?? []).map((g) => g.id));
  const groupCodes = new Set((courseGroups ?? []).map((g) => g.code));
  const [t, pm, format] = await Promise.all([
    getTranslations("Registrar"),
    getTranslations("Payments.methods"),
    getFormatter(),
  ]);
  const money = (n: number | null) =>
    n == null
      ? "—"
      : format.number(n, {
          style: "currency",
          currency: "LYD",
          minimumFractionDigits: 0,
          maximumFractionDigits: 2,
        });
  const day = (d: string) => format.dateTime(new Date(d), { dateStyle: "medium" });

  // Which enrollments to show: the one asked for, the search matches, or those still owing.
  let query = supabase.from("enrollments").select(ENROLLMENT_SELECT).neq("status", "cancelled");
  if (courseGroups) {
    query = query.in("group_id", [...groupIds].concat("00000000-0000-0000-0000-000000000000"));
  }
  if (one) {
    query = query.eq("id", one);
  } else if (q) {
    // Name, phone, email, course or group code.
    const { data: found } = await supabase.rpc("registrar_list_enrollments", {
      p_search: q,
      p_status: "active",
      p_limit: 50,
    });
    query = query.in("id", (found ?? []).map((e) => e.id).concat("00000000-0000-0000-0000-000000000000"));
  } else {
    const { data: owing } = await supabase
      .from("enrollment_balances")
      .select("enrollment_id")
      .neq("payment_status", "paid")
      .limit(50);
    query = query.in(
      "id",
      (owing ?? []).map((o) => o.enrollment_id).concat("00000000-0000-0000-0000-000000000000"),
    );
  }
  const [{ data: enrollments }, pendingRes, historyRes] = await Promise.all([
    query.order("created_at", { ascending: false }).limit(50),
    supabase
      .from("payments")
      .select(
        "id, amount_lyd, method, reference, paid_on, payer_note, proof_path, created_at, enrollments!inner(id, user_id, group_id, profiles(full_name_ar, full_name_en), course_groups(code, courses(title_ar, title_en)))",
      )
      .eq("status", "pending")
      .order("created_at"),
    supabase.rpc("registrar_list_payments", {
      p_search: q || undefined,
      p_enrollment: one ?? undefined,
      p_limit: 50,
    }),
  ]);
  const history = (historyRes.data ?? []).filter(
    (p) => p.status !== "pending" && (!courseGroups || groupCodes.has(p.group_code)),
  );
  const reported = (pendingRes.data ?? []).filter(
    (p) => !courseGroups || groupIds.has(p.enrollments?.group_id ?? ""),
  );
  const list = enrollments ?? [];
  // Libya is UTC+2 all year.
  const today = new Date(requestTime() + 2 * 3600_000).toISOString().slice(0, 10);
  const [balances, groups] = await Promise.all([balancesFor(list.map((e) => e.id)), registrarGroups(l)]);

  return (
    <>
      <AdminHeader title={t("payments.title")} sub={Boolean(courseId)} />
      <p className="max-w-3xl text-sm text-muted">{t("payments.intro")}</p>
      <StaffAlerts locale={l} />

      <Card>
        <details open={!one && !q}>
          <summary className="cursor-pointer text-lg font-bold text-brand">{t("direct.title")}</summary>
          <div className="mt-3 flex flex-col gap-3">
            <p className="max-w-3xl text-sm text-muted">{t("direct.intro")}</p>
            <DirectPaymentForm groups={groups} today={today} />
          </div>
        </details>
      </Card>

      <form role="search" className="flex flex-wrap items-end gap-3">
        {embedded ? (
          <>
            <input type="hidden" name="id" value={courseId} />
            <input type="hidden" name="tab" value="payments" />
          </>
        ) : courseId ? (
          <input type="hidden" name="course" value={courseId} />
        ) : null}
        <label className="flex min-w-64 flex-1 flex-col gap-1 text-sm font-medium">
          {t("payments.search")}
          <input
            name="q"
            defaultValue={q}
            className="min-h-11 rounded-lg border border-line bg-white px-3 font-normal"
            dir="auto"
          />
        </label>
        <button type="submit" className={buttonStyles.secondary}>
          {t("trainees.searchButton")}
        </button>
        {one || q ? (
          <Link href={listHref("/admin/registration/payments", "payments", embedded ? courseId : undefined, courseId && !embedded ? new URLSearchParams({ course: courseId }) : undefined)} className="text-sm">
            {t("payments.showOwing")}
          </Link>
        ) : null}
      </form>

      <section className="flex flex-col gap-3" aria-labelledby="owing">
        <h2 id="owing" className="text-lg font-bold text-brand">
          {one || q ? t("payments.results") : t("payments.owing")}
        </h2>
        {list.length === 0 ? <EmptyState>{t("payments.none")}</EmptyState> : null}
        {list.map((e) => {
          const b = balances.get(e.id);
          const canPay = b != null && b.amount_due_lyd != null && (b.balance_lyd ?? 0) > 0;
          return (
            <Card key={e.id} className="flex flex-col gap-3">
              <div className="flex flex-wrap items-start justify-between gap-2 text-sm">
                <div className="flex flex-col gap-1">
                  <Link
                    href={`/admin/registration/trainees?id=${e.user_id}`}
                    className="text-base font-semibold"
                  >
                    {personName(e.profiles, l) ?? "—"}
                  </Link>
                  <span>
                    {e.course_groups?.courses ? (
                      <CourseName title={pick(e.course_groups.courses, "title", l)} />
                    ) : (
                      "—"
                    )}{" "}
                    · <bdi dir="ltr">{e.course_groups?.code}</bdi>
                  </span>
                  <span className="text-muted">
                    {t("fields.fee")}: <bdi dir="ltr">{money(b?.amount_due_lyd ?? null)}</bdi> ·{" "}
                    {t("fields.paid")}: <bdi dir="ltr">{money(b?.paid_lyd ?? 0)}</bdi> · {t("fields.balance")}
                    : <bdi dir="ltr">{money(b?.balance_lyd ?? null)}</bdi>
                  </span>
                </div>
                <PayStatus balance={b} />
              </div>
              {canPay ? (
                <details open={Boolean(one)} className="rounded-lg border border-line p-3">
                  <summary className="cursor-pointer font-semibold text-brand">
                    {t("payments.record")}
                  </summary>
                  <div className="mt-3">
                    <PaymentForm enrollmentId={e.id} balance={Number(b.balance_lyd)} today={today} />
                  </div>
                </details>
              ) : b?.amount_due_lyd == null ? (
                <Alert tone="info">{t("payments.feeNotSetHelp")}</Alert>
              ) : null}
            </Card>
          );
        })}
      </section>

      <section className="flex flex-col gap-3" aria-labelledby="reported">
        <h2 id="reported" className="text-lg font-bold text-brand">
          {t("payments.reported")}
        </h2>
        <p className="text-sm text-muted">{t("payments.reportedIntro")}</p>
        {reported.length === 0 ? <EmptyState>{t("payments.noReported")}</EmptyState> : null}
        {reported.map((p) => (
          <Card key={p.id} className="flex flex-col gap-3">
            <div className="flex flex-wrap items-start justify-between gap-2 text-sm">
              <div className="flex flex-col gap-1">
                <span className="font-semibold text-brand">
                  {personName(p.enrollments?.profiles, l) ?? "—"}
                </span>
                <span>
                  {p.enrollments?.course_groups?.courses ? (
                    <CourseName title={pick(p.enrollments.course_groups.courses, "title", l)} />
                  ) : null}{" "}
                  · <bdi dir="ltr">{p.enrollments?.course_groups?.code}</bdi>
                </span>
                <span>
                  <bdi dir="ltr">{money(Number(p.amount_lyd))}</bdi> · {pm(p.method as "cash")}
                  {p.reference ? (
                    <>
                      {" · "}
                      <bdi dir="ltr">{p.reference}</bdi>
                    </>
                  ) : null}
                  {p.paid_on ? ` · ${day(p.paid_on)}` : ""}
                </span>
                {p.payer_note ? <span className="text-muted">“{p.payer_note}”</span> : null}
                {p.proof_path ? <PaymentProofLink path={p.proof_path} /> : null}
              </div>
              <span className="text-xs text-muted">{day(p.created_at)}</span>
            </div>
            {/* Admins can also reject with a reason (and the trainee is emailed); the registrar confirms. */}
            {admin ? <ReviewPaymentForm paymentId={p.id} /> : <ConfirmPaymentForm paymentId={p.id} />}
          </Card>
        ))}
      </section>
      <section className="flex flex-col gap-3" aria-labelledby="history">
        <h2 id="history" className="text-lg font-bold text-brand">
          {t("payments.history")}
        </h2>
        <p className="text-sm text-muted">{t("payments.historyIntro")}</p>
        {history.length === 0 ? (
          <EmptyState>{t("payments.noHistory")}</EmptyState>
        ) : (
          <Table
            head={[
              t("receipt.number"),
              t("receipt.trainee"),
              t("receipt.course"),
              t("fields.amount"),
              t("receipt.paidOn"),
              t("payments.approvedBy"),
              t("receipt.status"),
            ]}
          >
            {history.map((p) => (
              <tr key={p.id} className="align-top">
                <td className="px-4 py-3">
                  {p.receipt_id ? (
                    <Link
                      href={`/admin/registration/receipts/view?id=${p.receipt_id}`}
                      className="font-semibold"
                    >
                      <bdi dir="ltr">{p.receipt_no}</bdi>
                    </Link>
                  ) : (
                    "—"
                  )}
                  {p.corrects_payment_id ? (
                    <div className="text-xs text-muted">{t("payments.correction")}</div>
                  ) : null}
                </td>
                <td className="px-4 py-3">
                  <Link href={`/admin/registration/trainees?id=${p.user_id}`}>
                    {personName({ full_name_ar: p.trainee_name_ar, full_name_en: p.trainee_name_en }, l) ??
                      p.email}
                  </Link>
                  {p.phone ? (
                    <div dir="ltr" className="text-xs text-muted">
                      {p.phone}
                    </div>
                  ) : null}
                </td>
                <td className="px-4 py-3">
                  {pick(p, "course_title", l)}
                  <div className="text-xs text-muted">
                    <bdi dir="ltr">{p.group_code}</bdi>
                  </div>
                </td>
                <td className="px-4 py-3">
                  <bdi dir="ltr">{money(Number(p.amount_lyd))}</bdi>
                  <div className="text-xs text-muted">
                    {pm(p.method as "cash")}
                    {p.reference ? (
                      <>
                        {" · "}
                        <bdi dir="ltr">{p.reference}</bdi>
                      </>
                    ) : null}
                  </div>
                </td>
                <td className="px-4 py-3">{p.paid_on ? day(p.paid_on) : "—"}</td>
                <td className="px-4 py-3">
                  {pick(p, "approved_by", l) ?? "—"}
                  {p.reviewed_at ? <div className="text-xs text-muted">{day(p.reviewed_at)}</div> : null}
                </td>
                <td className="px-4 py-3">
                  {p.receipt_status === "voided" ? (
                    <StatusBadge status="revoked" label={t("receipts.status.voided")} />
                  ) : (
                    <StatusBadge status={p.status} />
                  )}
                </td>
              </tr>
            ))}
          </Table>
        )}
      </section>
    </>
  );
}
