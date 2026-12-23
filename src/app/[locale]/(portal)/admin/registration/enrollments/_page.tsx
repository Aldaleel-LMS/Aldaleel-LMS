import type { PageProps } from "@/lib/runtime/types";
import type { Locale } from "@/i18n/routing";
import { getFormatter, getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { Link } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/server";
import { personName } from "@/lib/admin/ops-queries";
import { pick } from "@/lib/i18n/pick";
import { AdminHeader, StatusBadge, Table } from "@/components/admin/ui";
import { EmptyState } from "@/components/ui/empty-state";
import { buttonStyles } from "@/components/ui/button";
import { PayStatus } from "@/components/registrar/pay-status";

const PAY = ["unpaid", "partial", "paid"] as const;
const STATUS = ["active", "pending", "confirmed", "completed", "cancelled"] as const;
const field = "min-h-11 rounded-lg border border-line bg-white px-3 font-normal";
const uuid = /^[0-9a-f-]{36}$/i;

/** Every enrollment: trainee, course, group, date, who registered it, fee and payment status. */
export default async function Page({
  params,
  searchParams,
}: PageProps<"/[locale]/admin/registration/enrollments">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const l = locale as Locale;
  const sp = await searchParams;
  const str = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string).trim().slice(0, 100) : "");
  const q = str("q");
  const course = uuid.test(str("course")) ? str("course") : "";
  const group = uuid.test(str("group")) ? str("group") : "";
  const pay = (PAY as readonly string[]).includes(str("pay")) ? str("pay") : "";
  const status = (STATUS as readonly string[]).includes(str("status")) ? str("status") : "active";
  const page = Math.max(Number(str("page")) || 1, 1);
  const size = 50;
  const supabase = await createClient();
  const [t, st, format, groupsRes, res] = await Promise.all([
    getTranslations("Registrar"),
    getTranslations("Admin.status"),
    getFormatter(),
    supabase.rpc("registrar_groups", {}),
    supabase.rpc("registrar_list_enrollments", {
      p_search: q || undefined,
      p_course: course || undefined,
      p_group: group || undefined,
      p_status: status,
      p_payment_status: pay || undefined,
      p_limit: size,
      p_offset: (page - 1) * size,
    }),
  ]);
  const rows = res.data ?? [];
  const total = Number(rows[0]?.total ?? 0);
  const groups = groupsRes.data ?? [];
  const courses = [...new Map(groups.map((g) => [g.course_id, pick(g, "course_title", l)])).entries()];
  const money = (n: number | null) =>
    n == null
      ? "—"
      : format.number(Number(n), {
          style: "currency",
          currency: "LYD",
          minimumFractionDigits: 0,
          maximumFractionDigits: 2,
        });
  const day = (d: string) => format.dateTime(new Date(d), { dateStyle: "medium" });
  const keep = (extra: Record<string, string | number>) => {
    const u = new URLSearchParams();
    for (const [k, v] of Object.entries({ q, course, group, pay, status, ...extra })) {
      if (v !== "" && v !== undefined) u.set(k, String(v));
    }
    return `/admin/registration/enrollments?${u.toString()}`;
  };

  return (
    <>
      <AdminHeader title={t("enrollments.title")} />
      <p className="max-w-3xl text-sm text-muted">{t("enrollments.intro")}</p>

      <form role="search" className="flex flex-wrap items-end gap-3">
        <label className="flex min-w-64 flex-[2] flex-col gap-1 text-sm font-medium">
          {t("enrollments.search")}
          <input name="q" defaultValue={q} className={field} dir="auto" />
        </label>
        <label className="flex min-w-40 flex-1 flex-col gap-1 text-sm font-medium">
          {t("fields.course")}
          <select name="course" defaultValue={course} className={field}>
            <option value="">{t("enrollments.allCourses")}</option>
            {courses.map(([id, title]) => (
              <option key={id} value={id}>
                {title}
              </option>
            ))}
          </select>
        </label>
        <label className="flex min-w-40 flex-1 flex-col gap-1 text-sm font-medium">
          {t("fields.groupCode")}
          <select name="group" defaultValue={group} className={field}>
            <option value="">{t("enrollments.allGroups")}</option>
            {groups
              .filter((g) => !course || g.course_id === course)
              .map((g) => (
                <option key={g.id} value={g.id}>
                  {g.code}
                </option>
              ))}
          </select>
        </label>
        <label className="flex min-w-40 flex-1 flex-col gap-1 text-sm font-medium">
          {t("enrollments.status")}
          <select name="status" defaultValue={status} className={field}>
            {STATUS.map((s) => (
              <option key={s} value={s}>
                {s === "active" ? t("enrollments.active") : st(s as "pending")}
              </option>
            ))}
          </select>
        </label>
        <label className="flex min-w-40 flex-1 flex-col gap-1 text-sm font-medium">
          {t("enrollments.payment")}
          <select name="pay" defaultValue={pay} className={field}>
            <option value="">{t("enrollments.allPayments")}</option>
            {PAY.map((s) => (
              <option key={s} value={s}>
                {t(`payStatus.${s}`)}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" className={buttonStyles.secondary}>
          {t("trainees.searchButton")}
        </button>
      </form>

      <p className="text-sm text-muted">{t("enrollments.count", { count: total })}</p>
      {res.error ? <EmptyState>{t("loadError")}</EmptyState> : null}
      {rows.length === 0 && !res.error ? (
        <EmptyState>{t("enrollments.none")}</EmptyState>
      ) : (
        <Table
          head={[
            t("receipt.trainee"),
            t("receipt.course"),
            t("enrollments.registered"),
            t("fields.fee"),
            t("fields.paid"),
            t("fields.balance"),
            t("enrollments.status"),
            "",
          ]}
        >
          {rows.map((e) => (
            <tr key={e.id} className="align-top">
              <td className="px-4 py-3">
                <Link href={`/admin/registration/trainees?id=${e.user_id}`} className="font-semibold">
                  {personName({ full_name_ar: e.trainee_name_ar, full_name_en: e.trainee_name_en }, l) ??
                    e.email}
                </Link>
                <div dir="ltr" className="text-xs text-muted">
                  {[e.phone, e.email].filter(Boolean).join(" · ")}
                </div>
              </td>
              <td className="px-4 py-3">
                {pick(e, "course_title", l)}
                <div className="text-xs text-muted">
                  <bdi dir="ltr" className="whitespace-nowrap">
                    {e.group_code}
                  </bdi>
                </div>
              </td>
              <td className="px-4 py-3">
                {day(e.created_at)}
                <div className="text-xs text-muted">
                  {e.self_registered
                    ? t("enrollments.self")
                    : t("enrollments.by", { name: pick(e, "registered_by", l) ?? "—" })}
                </div>
              </td>
              <td className="px-4 py-3">
                <bdi dir="ltr">{money(e.amount_due_lyd)}</bdi>
              </td>
              <td className="px-4 py-3">
                <bdi dir="ltr">{money(e.paid_lyd)}</bdi>
              </td>
              <td className="px-4 py-3">
                <bdi dir="ltr">{money(e.balance_lyd)}</bdi>
              </td>
              <td className="px-4 py-3">
                <div className="flex flex-col items-start gap-1 whitespace-nowrap">
                  <StatusBadge status={e.status} />
                  <PayStatus
                    balance={{
                      enrollment_id: e.id,
                      amount_due_lyd: e.amount_due_lyd,
                      paid_lyd: e.paid_lyd,
                      balance_lyd: e.balance_lyd,
                      payment_status: e.payment_status,
                    }}
                  />
                </div>
              </td>
              <td className="px-4 py-3">
                {e.status !== "cancelled" && e.payment_status !== "paid" && e.amount_due_lyd != null ? (
                  <Link
                    href={`/admin/registration/payments?enrollment=${e.id}`}
                    className={`${buttonStyles.secondary} min-h-9 px-3 text-sm whitespace-nowrap no-underline`}
                  >
                    {t("payments.record")}
                  </Link>
                ) : null}
                {e.status !== "cancelled" && e.amount_due_lyd != null ? (
                  <Link
                    href={`/admin/registration/installments?enrollment=${e.id}`}
                    className={`${buttonStyles.secondary} mt-2 min-h-9 px-3 text-sm whitespace-nowrap no-underline`}
                  >
                    {t("installments.plan")}
                  </Link>
                ) : null}
              </td>
            </tr>
          ))}
        </Table>
      )}
      {total > size ? (
        <nav className="flex items-center gap-4 text-sm" aria-label={t("enrollments.pages")}>
          {page > 1 ? <Link href={keep({ page: page - 1 })}>← {t("enrollments.prev")}</Link> : null}
          <span className="font-latin">
            {page} / {Math.ceil(total / size)}
          </span>
          {page * size < total ? (
            <Link href={keep({ page: page + 1 })}>{t("enrollments.next")} →</Link>
          ) : null}
        </nav>
      ) : null}
    </>
  );
}
