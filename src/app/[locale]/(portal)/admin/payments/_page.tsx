import type { PageProps } from "@/lib/runtime/types";
import type { Locale } from "@/i18n/routing";
import { getFormatter, getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { Link } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/server";
import { personName } from "@/lib/admin/ops-queries";
import { pick } from "@/lib/i18n/pick";
import { scopedCourse } from "@/lib/admin/course-scope";
import { AdminHeader, StatusBadge } from "@/components/admin/ui";
import { ReviewPaymentForm } from "@/components/admin/operations-forms";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { CourseName } from "@/components/content/course-logo";

const SELECT =
  "id, amount_lyd, method, reference, paid_on, payer_note, status, review_note, created_at, reviewed_at, enrollments!inner(id, amount_due_lyd, group_id, profiles(full_name_ar, full_name_en, phone), course_groups!inner(code, course_id, courses(title_ar, title_en)))" as const;

export default async function AdminPaymentsPage({
  params,
  searchParams,
}: PageProps<"/[locale]/admin/payments">) {
  const { locale } = await params;
  const courseId = scopedCourse(await searchParams);
  setRequestLocale(locale as Locale);
  const l = locale as Locale;
  const [o, pm, format, supabase] = await Promise.all([
    getTranslations("Ops"),
    getTranslations("Payments.methods"),
    getFormatter(),
    createClient(),
  ]);
  const base = () => {
    const q = supabase.from("payments").select(SELECT);
    return courseId ? q.eq("enrollments.course_groups.course_id", courseId) : q;
  };
  const [pending, recent] = await Promise.all([
    base().eq("status", "pending").order("created_at"),
    base().neq("status", "pending").order("reviewed_at", { ascending: false }).limit(30),
  ]);
  const money = (n: number) => format.number(n, { style: "currency", currency: "LYD" });
  const day = (d: string) => format.dateTime(new Date(d), { dateStyle: "medium" });

  type Row = NonNullable<typeof pending.data>[number];
  const describe = (p: Row) => {
    const e = p.enrollments;
    const g = e?.course_groups;
    return (
      <div className="flex flex-col gap-1 text-sm">
        <span className="font-semibold text-brand">{personName(e?.profiles, l) ?? "—"}</span>
        <span className="text-muted">
          {g ? (
            <Link href={`/admin/groups/edit?id=${e?.group_id}`}>
              <bdi dir="ltr">{g.code}</bdi>
            </Link>
          ) : null}
          {g?.courses ? (
            <>
              {" · "}
              <CourseName title={pick(g.courses, "title", l)} />
            </>
          ) : null}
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
          {e?.amount_due_lyd != null ? (
            <span className="text-muted">
              {" "}
              ({o("fields.amountDue")}: <bdi dir="ltr">{money(Number(e.amount_due_lyd))}</bdi>)
            </span>
          ) : null}
        </span>
        {p.payer_note ? <span className="text-muted">“{p.payer_note}”</span> : null}
      </div>
    );
  };

  return (
    <>
      <AdminHeader title={o("paymentsTitle")} sub={!!courseId} />
      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-bold text-brand">{o("pendingPayments")}</h2>
        {(pending.data ?? []).length === 0 ? <EmptyState>{o("noPending")}</EmptyState> : null}
        {(pending.data ?? []).map((p) => (
          <Card key={p.id} className="flex flex-col gap-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              {describe(p)}
              <span className="text-xs text-muted">
                {o("fields.received")} {day(p.created_at)}
              </span>
            </div>
            <ReviewPaymentForm paymentId={p.id} />
          </Card>
        ))}
      </section>
      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-bold text-brand">{o("recentPayments")}</h2>
        {(recent.data ?? []).length === 0 ? <p className="text-sm text-muted">{o("noRecent")}</p> : null}
        <ul className="flex flex-col gap-2">
          {(recent.data ?? []).map((p) => (
            <li
              key={p.id}
              className="flex flex-wrap items-start justify-between gap-2 rounded-xl border border-line bg-white p-4"
            >
              {describe(p)}
              <div className="flex flex-col items-end gap-1 text-xs text-muted">
                <StatusBadge status={p.status} />
                {p.reviewed_at ? day(p.reviewed_at) : null}
                {p.review_note ? <span>{p.review_note}</span> : null}
              </div>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
