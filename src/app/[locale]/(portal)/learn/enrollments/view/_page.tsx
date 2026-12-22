import type { PageProps } from "@/lib/runtime/types";
import { notFound } from "next/navigation";
import type { Locale } from "@/i18n/routing";
import { getFormatter, getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { Link } from "@/i18n/navigation";
import { requireUser } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { pick } from "@/lib/i18n/pick";
import { uuid } from "@/lib/validation/common";
import { StatusBadge } from "@/components/admin/ui";
import { PlainText } from "@/components/content/plain-text";
import { TransferForm } from "@/components/portal/transfer-form";
import { Card } from "@/components/ui/card";
import { Alert } from "@/components/ui/alert";
import { buttonStyles } from "@/components/ui/button";
import { CourseHeader } from "@/components/content/course-card";

export default async function EnrollmentPage({ params }: PageProps<"/[locale]/learn/enrollments/[id]">) {
  const { locale, id } = await params;
  setRequestLocale(locale as Locale);
  const l = locale as Locale;
  const user = await requireUser(l, `/${locale}/learn/enrollments/view?id=${id}`);
  if (!uuid.safeParse(id).success) notFound();
  const supabase = await createClient();
  const [lt, pm, format, { data: e }] = await Promise.all([
    getTranslations("Learn"),
    getTranslations("Payments.methods"),
    getFormatter(),
    // RLS returns only the signed-in trainee's own enrollment (or staff/trainer access).
    supabase
      .from("enrollments")
      .select(
        "id, user_id, status, amount_due_lyd, created_at, group_id, course_groups(code, starts_on, ends_on, location_ar, location_en, delivery_option_id, courses(id, slug, title_ar, title_en, description_ar, description_en, audience_ar, audience_en, level, duration_hours)), payments(id, amount_lyd, method, reference, status, review_note, created_at)",
      )
      .eq("id", id)
      .maybeSingle(),
  ]);
  if (!e || e.user_id !== user.id) notFound();
  const g = e.course_groups;
  const [{ data: sessions }, { data: links }, { data: bank }, { data: receiptRows }] = await Promise.all([
    supabase
      .from("group_sessions")
      .select("id, starts_at, ends_at, title_ar, title_en, location_ar, location_en")
      .eq("group_id", e.group_id)
      .order("starts_at"),
    e.status === "confirmed" || e.status === "completed"
      ? supabase.rpc("group_session_links", { p_group_id: e.group_id })
      : Promise.resolve({ data: [] as { session_id: string; meeting_url: string }[] }),
    supabase
      .from("site_settings")
      .select("value_ar, value_en")
      .eq("key", "payment.bank_details")
      .maybeSingle(),
    // RLS returns only the trainee's own receipts.
    supabase.from("payment_receipts").select("id, payment_id, receipt_no, status").eq("enrollment_id", e.id),
  ]);
  const receiptOf = new Map((receiptRows ?? []).map((r) => [r.payment_id, r]));
  const linkOf = new Map((links ?? []).map((x) => [x.session_id, x.meeting_url]));
  const money = (n: number) => format.number(n, { style: "currency", currency: "LYD" });
  const when = (iso: string) =>
    format.dateTime(new Date(iso), { dateStyle: "full", timeStyle: "short", timeZone: "Africa/Tripoli" });
  const paid = e.payments
    .filter((p) => p.status === "approved")
    .reduce((s, p) => s + Number(p.amount_lyd), 0);
  const due = e.amount_due_lyd !== null ? Number(e.amount_due_lyd) : null;
  const bankText = bank ? pick(bank, "value", l) : null;
  const payments = [...e.payments].sort((a, b) => b.created_at.localeCompare(a.created_at));

  return (
    <>
      <Link href="/learn" className="text-sm">
        {lt("back")}
      </Link>
      {g?.courses ? (
        <CourseHeader
          course={g.courses}
          locale={l}
          eyebrow={lt("group", { code: g.code ?? "" })}
          href={`/courses/view?slug=${g.courses.slug}`}
          aside={<StatusBadge status={e.status} />}
        />
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-bold text-brand">{lt("enrollment")}</h1>
          <StatusBadge status={e.status} />
        </div>
      )}

      {e.status === "confirmed" ? <Alert tone="success">{lt("confirmedBody")}</Alert> : null}
      {(e.status === "confirmed" || e.status === "completed") && g?.courses ? (
        <Link
          href={`/learn/courses/view?slug=${g.courses.slug}`}
          className={`${buttonStyles.primary} self-start`}
        >
          {lt("openCourse")}
        </Link>
      ) : null}
      {e.status === "cancelled" ? <Alert tone="error">{lt("cancelledBody")}</Alert> : null}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="flex flex-col gap-6 lg:col-span-2">
          {e.status === "pending" ? (
            <Card className="flex flex-col gap-4">
              <h2 className="text-lg font-bold text-brand">{lt("pendingTitle")}</h2>
              <p className="text-sm">{lt("pendingBody")}</p>
              <div className="flex flex-col gap-1 rounded-lg bg-canvas p-4 text-sm">
                <span className="font-semibold">{lt("bankDetails")}</span>
                {bankText ? (
                  <PlainText text={bankText} />
                ) : (
                  <span className="text-muted">{lt("bankPending")}</span>
                )}
              </div>
              <h3 className="font-semibold text-brand">{lt("reportTransfer")}</h3>
              <TransferForm
                enrollmentId={e.id}
                suggested={due !== null ? Math.max(due - paid, 0) || null : null}
              />
            </Card>
          ) : null}

          <Card className="flex flex-col gap-3">
            <h2 className="text-lg font-bold text-brand">{lt("sessions")}</h2>
            {(sessions ?? []).length === 0 ? (
              <p className="text-sm text-muted">{lt("noSessions")}</p>
            ) : (
              <ul className="flex flex-col divide-y divide-line text-sm">
                {(sessions ?? []).map((s) => (
                  <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                    <span className="flex flex-col">
                      <span className="font-semibold">{when(s.starts_at)}</span>
                      <span className="text-muted">
                        {[pick(s, "title", l), pick(s, "location", l)].filter(Boolean).join(" · ")}
                      </span>
                    </span>
                    {linkOf.get(s.id) ? (
                      <a
                        href={linkOf.get(s.id)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={buttonStyles.secondary}
                      >
                        {lt("join")}
                      </a>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <aside className="flex flex-col gap-6">
          <Card className="flex flex-col gap-3 text-sm">
            <dl className="flex flex-col gap-3">
              <div>
                <dt className="text-muted">{lt("amountDue")}</dt>
                <dd className="font-semibold" dir={due !== null ? "ltr" : undefined}>
                  {due !== null ? (
                    money(due)
                  ) : (
                    <span className="font-normal text-muted">{lt("amountTbd")}</span>
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-muted">{lt("paid")}</dt>
                <dd className="font-semibold" dir="ltr">
                  {money(paid)}
                </dd>
              </div>
              {due !== null ? (
                <div>
                  <dt className="text-muted">{lt("remaining")}</dt>
                  <dd className="font-semibold" dir="ltr">
                    {money(Math.max(due - paid, 0))}
                  </dd>
                </div>
              ) : null}
              {g && pick(g, "location", l) ? (
                <div>
                  <dt className="text-muted">{lt("location")}</dt>
                  <dd>{pick(g, "location", l)}</dd>
                </div>
              ) : null}
            </dl>
          </Card>
          <Card className="flex flex-col gap-3">
            <h2 className="text-lg font-bold text-brand">{lt("payments")}</h2>
            {payments.length === 0 ? (
              <p className="text-sm text-muted">{lt("noPayments")}</p>
            ) : (
              <ul className="flex flex-col divide-y divide-line text-sm">
                {payments.map((p) => (
                  <li key={p.id} className="flex flex-col gap-1 py-2">
                    <span className="flex items-center justify-between gap-2">
                      <span>
                        <bdi dir="ltr">{money(Number(p.amount_lyd))}</bdi> · {pm(p.method as "cash")}
                      </span>
                      <StatusBadge status={p.status} />
                    </span>
                    {p.reference ? (
                      <span className="text-muted" dir="ltr">
                        {p.reference}
                      </span>
                    ) : null}
                    {p.review_note ? (
                      <span className="text-muted">{lt("reviewNote", { note: p.review_note })}</span>
                    ) : null}
                    {receiptOf.get(p.id) ? (
                      <Link href={`/learn/receipts/view?id=${receiptOf.get(p.id)!.id}`}>
                        {lt("viewReceipt")} <bdi dir="ltr">{receiptOf.get(p.id)!.receipt_no}</bdi>
                      </Link>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </aside>
      </div>
    </>
  );
}
