import type { PageProps } from "@/lib/runtime/types";
import type { Locale } from "@/i18n/routing";
import { getFormatter, getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { Link } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/server";
import { personName } from "@/lib/admin/ops-queries";
import { pick } from "@/lib/i18n/pick";
import { balancesFor, registrarGroups } from "@/lib/registrar/queries";
import { AdminHeader, StatusBadge } from "@/components/admin/ui";
import { Card } from "@/components/ui/card";
import { Alert } from "@/components/ui/alert";
import { EmptyState } from "@/components/ui/empty-state";
import { buttonStyles } from "@/components/ui/button";
import { CourseName } from "@/components/content/course-logo";
import { EditTraineeForm, EnrollForm, NewTraineeForm } from "@/components/registrar/forms";
import { PayStatus } from "@/components/registrar/pay-status";
import { accountNo } from "@/components/registrar/receipt-document";

export default async function Page({
  params,
  searchParams,
}: PageProps<"/[locale]/admin/registration/trainees">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const l = locale as Locale;
  const sp = await searchParams;
  const id = typeof sp.id === "string" ? sp.id : null;
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 100) : "";
  const supabase = await createClient();
  const [t, format, groups] = await Promise.all([
    getTranslations("Registrar"),
    getFormatter(),
    registrarGroups(l),
  ]);
  const day = (d: string) => format.dateTime(new Date(d), { dateStyle: "medium" });
  const money = (n: number | null) =>
    n == null
      ? "—"
      : format.number(n, {
          style: "currency",
          currency: "LYD",
          minimumFractionDigits: 0,
          maximumFractionDigits: 2,
        });

  if (id) {
    const { data: found } = await supabase.rpc("registrar_list_trainees", { p_id: id, p_limit: 1 });
    const trainee = found?.[0];
    if (!trainee) {
      return (
        <>
          <AdminHeader title={t("trainees.title")} />
          <EmptyState>{t("trainees.notFound")}</EmptyState>
        </>
      );
    }
    const [enr, receipts] = await Promise.all([
      supabase
        .from("enrollments")
        .select("id, status, created_at, amount_due_lyd, course_groups(code, courses(title_ar, title_en))")
        .eq("user_id", id)
        .order("created_at", { ascending: false }),
      supabase
        .from("payment_receipts")
        .select("id, receipt_no, issued_at, amount_paid_lyd, status, course_title_ar, course_title_en")
        .eq("trainee_id", id)
        .order("issued_at", { ascending: false }),
    ]);
    const enrollments = enr.data ?? [];
    const balances = await balancesFor(enrollments.map((e) => e.id));
    return (
      <>
        <AdminHeader title={personName(trainee, l) ?? trainee.email} />
        {sp.created ? <Alert tone="success">{t("trainees.created")}</Alert> : null}
        {sp.existing === "email" || sp.existing === "phone" ? (
          <Alert tone="info">{t(`trainees.existing.${sp.existing}`)}</Alert>
        ) : null}
        <p className="text-sm text-muted">
          {t("receipt.account")}:{" "}
          <bdi dir="ltr" className="font-latin">
            {accountNo(trainee.id)}
          </bdi>{" "}
          · <bdi dir="ltr">{[trainee.email, trainee.phone].filter(Boolean).join(" · ")}</bdi> ·{" "}
          {t("trainees.joined")} {day(trainee.created_at)}
        </p>
        <Card className="flex flex-col gap-3">
          <h2 className="text-lg font-bold text-brand">{t("trainees.basicData")}</h2>
          <EditTraineeForm trainee={trainee} />
          <p className="text-xs text-muted">{t("trainees.noDelete")}</p>
        </Card>

        <section className="flex flex-col gap-3" aria-labelledby="enr">
          <h2 id="enr" className="text-lg font-bold text-brand">
            {t("trainees.enrollments")}
          </h2>
          {enrollments.length === 0 ? <EmptyState>{t("trainees.noEnrollments")}</EmptyState> : null}
          <ul className="flex flex-col gap-2">
            {enrollments.map((e) => {
              const b = balances.get(e.id);
              return (
                <li
                  key={e.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-white p-4 text-sm"
                >
                  <div className="flex flex-col gap-1">
                    <span className="font-semibold">
                      {e.course_groups?.courses ? (
                        <CourseName title={pick(e.course_groups.courses, "title", l)} />
                      ) : (
                        "—"
                      )}{" "}
                      · <bdi dir="ltr">{e.course_groups?.code}</bdi>
                    </span>
                    <span className="text-muted">
                      {t("fields.fee")}: <bdi dir="ltr">{money(b?.amount_due_lyd ?? null)}</bdi> ·{" "}
                      {t("fields.paid")}: <bdi dir="ltr">{money(b?.paid_lyd ?? 0)}</bdi> ·{" "}
                      {t("fields.balance")}: <bdi dir="ltr">{money(b?.balance_lyd ?? null)}</bdi>
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={e.status} />
                    <PayStatus balance={b} />
                    {e.status !== "cancelled" && b?.payment_status !== "paid" && b?.amount_due_lyd != null ? (
                      <Link
                        href={`/admin/registration/payments?enrollment=${e.id}`}
                        className={`${buttonStyles.secondary} min-h-9 px-3 text-sm no-underline`}
                      >
                        {t("payments.record")}
                      </Link>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
          <Card className="flex flex-col gap-2">
            <h3 className="font-bold text-brand">{t("trainees.enrollIn")}</h3>
            <EnrollForm userId={trainee.id} groups={groups} />
          </Card>
        </section>

        <section className="flex flex-col gap-3" aria-labelledby="rc">
          <h2 id="rc" className="text-lg font-bold text-brand">
            {t("receipts.title")}
          </h2>
          {(receipts.data ?? []).length === 0 ? (
            <p className="text-sm text-muted">{t("receipts.none")}</p>
          ) : null}
          <ul className="flex flex-col gap-2">
            {(receipts.data ?? []).map((r) => (
              <li
                key={r.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-white p-3 text-sm"
              >
                <Link href={`/admin/registration/receipts/view?id=${r.id}`} className="font-semibold">
                  <bdi dir="ltr">{r.receipt_no}</bdi>
                </Link>
                <span>{pick(r, "course_title", l)}</span>
                <bdi dir="ltr">{money(Number(r.amount_paid_lyd))}</bdi>
                <span className="text-muted">{day(r.issued_at)}</span>
                <StatusBadge
                  status={r.status === "valid" ? "valid" : "revoked"}
                  label={t(`receipts.status.${r.status as "valid"}`)}
                />
              </li>
            ))}
          </ul>
        </section>
      </>
    );
  }

  const { data } = await supabase.rpc("registrar_list_trainees", { p_search: q || undefined, p_limit: 100 });
  const rows = data ?? [];
  return (
    <>
      <AdminHeader title={t("trainees.title")} />
      <p className="max-w-3xl text-sm text-muted">{t("trainees.intro")}</p>
      <form role="search" className="flex flex-wrap items-end gap-3">
        <label className="flex min-w-64 flex-1 flex-col gap-1 text-sm font-medium">
          {t("trainees.search")}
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
      </form>
      {rows.length === 0 ? (
        <EmptyState>{t("trainees.none")}</EmptyState>
      ) : (
        <ul className="flex flex-col gap-2">
          {rows.map((u) => (
            <li
              key={u.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-white p-4 text-sm"
            >
              <div className="flex flex-col">
                <Link href={`/admin/registration/trainees?id=${u.id}`} className="font-semibold">
                  {personName(u, l) ?? u.email}
                </Link>
                <span dir="ltr" className="text-muted">
                  {[u.email, u.phone].filter(Boolean).join(" · ")}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-muted">
                <span>{t("trainees.enrollmentCount", { count: u.active_enrollments })}</span>
                <span>
                  {t("trainees.joined")} {day(u.created_at)}
                </span>
                {!u.is_active ? <span className="text-danger">{t("trainees.inactive")}</span> : null}
              </div>
            </li>
          ))}
        </ul>
      )}
      <Card className="flex scroll-mt-24 flex-col gap-3" id="new-trainee">
        <h2 className="text-lg font-bold text-brand">{t("trainees.newTitle")}</h2>
        <p className="text-sm text-muted">{t("trainees.newIntro")}</p>
        <NewTraineeForm groups={groups} />
      </Card>
    </>
  );
}
