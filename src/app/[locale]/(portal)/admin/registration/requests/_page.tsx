import type { PageProps } from "@/lib/runtime/types";
import type { Locale } from "@/i18n/routing";
import { getFormatter, getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { Link } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/server";
import { personName } from "@/lib/admin/ops-queries";
import { pick } from "@/lib/i18n/pick";
import { registrarGroups } from "@/lib/registrar/queries";
import { AdminHeader, StatusBadge } from "@/components/admin/ui";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { CourseName } from "@/components/content/course-logo";
import {
  DecideEnrollmentForm,
  EnrollForm,
  NewTraineeForm,
  RequestStatusForm,
} from "@/components/registrar/forms";

const REQUEST_STYLE: Record<string, string> = {
  new: "pending",
  contacted: "review",
  converted: "approved",
  closed: "rejected",
};

export default async function Page({
  params,
  searchParams,
}: PageProps<"/[locale]/admin/registration/requests">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const l = locale as Locale;
  const sp = await searchParams;
  const view = sp.view === "done" ? "done" : "open";
  const supabase = await createClient();
  const [t, cm, format, groups, requests, pending, accounts, trainees] = await Promise.all([
    getTranslations("Registrar"),
    getTranslations("Catalog.modes"),
    getFormatter(),
    registrarGroups(l),
    supabase
      .from("registration_requests")
      .select(
        "id, course_id, name, email, phone, preferred_mode, message, status, staff_note, created_at, handled_at, courses(title_ar, title_en)",
      )
      .in("status", view === "open" ? ["new", "contacted"] : ["converted", "closed"])
      .order("created_at", { ascending: view === "open" })
      .limit(100),
    supabase
      .from("enrollments")
      .select(
        "id, created_at, amount_due_lyd, user_id, profiles(full_name_ar, full_name_en, phone), course_groups(code, course_id, courses(title_ar, title_en))",
      )
      .eq("status", "pending")
      .order("created_at")
      .limit(100),
    supabase.rpc("registrar_list_trainees", { p_without_enrollment: true, p_limit: 100 }),
    supabase.rpc("registrar_list_trainees", { p_limit: 200 }),
  ]);
  const day = (d: string) => format.dateTime(new Date(d), { dateStyle: "medium" });
  const money = (n: number) =>
    format.number(n, {
      style: "currency",
      currency: "LYD",
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    });
  const byEmail = new Map((trainees.data ?? []).map((u) => [u.email.toLowerCase(), u]));
  const reqLabel = (s: string) => t(`requests.status.${s as "new"}`);

  return (
    <>
      <AdminHeader title={t("requests.title")} />
      <p className="max-w-3xl text-sm text-muted">{t("requests.intro")}</p>

      <nav
        aria-label={t("requests.title")}
        className="flex w-fit gap-1 rounded-xl border border-line bg-white p-1"
      >
        {(["open", "done"] as const).map((v) => (
          <Link
            key={v}
            href={v === "open" ? "/admin/registration/requests" : "/admin/registration/requests?view=done"}
            aria-current={view === v ? "page" : undefined}
            className={`rounded-lg px-4 py-2 text-sm font-semibold no-underline ${
              view === v ? "bg-brand text-white hover:text-white" : "text-brand hover:bg-brand-light"
            }`}
          >
            {t(`requests.tab.${v}`)}
          </Link>
        ))}
      </nav>

      <section aria-labelledby="form-requests" className="flex flex-col gap-3">
        <h2 id="form-requests" className="text-lg font-bold text-brand">
          {t("requests.formRequests")}
        </h2>
        {(requests.data ?? []).length === 0 ? <EmptyState>{t("requests.none")}</EmptyState> : null}
        {(requests.data ?? []).map((r) => {
          const existing = byEmail.get(r.email.toLowerCase());
          return (
            <Card key={r.id} className="flex flex-col gap-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex flex-col gap-1 text-sm">
                  <span className="text-base font-semibold text-brand">{r.name}</span>
                  <span dir="ltr" className="text-muted">
                    {[r.email, r.phone].filter(Boolean).join(" · ")}
                  </span>
                  <span>
                    {r.courses ? <CourseName title={pick(r.courses, "title", l)} /> : null}
                    {r.preferred_mode ? ` · ${cm(r.preferred_mode as "in_person")}` : ""}
                  </span>
                  {r.message ? <span className="text-muted">“{r.message}”</span> : null}
                  {r.staff_note ? (
                    <span className="text-muted">
                      {t("fields.adminNote")}: {r.staff_note}
                    </span>
                  ) : null}
                </div>
                <div className="flex flex-col items-end gap-1 text-xs text-muted">
                  <StatusBadge status={REQUEST_STYLE[r.status] ?? r.status} label={reqLabel(r.status)} />
                  {day(r.created_at)}
                </div>
              </div>
              {view === "open" ? (
                <>
                  <details className="rounded-lg border border-line p-3">
                    <summary className="cursor-pointer font-semibold text-brand">
                      {existing ? t("requests.acceptExisting") : t("requests.acceptNew")}
                    </summary>
                    <div className="mt-3">
                      {existing ? (
                        <EnrollForm
                          userId={existing.id}
                          groups={groups}
                          requestId={r.id}
                          courseId={r.course_id}
                        />
                      ) : (
                        <NewTraineeForm
                          groups={groups}
                          requestId={r.id}
                          courseId={r.course_id}
                          requireGroup
                          defaults={{ name: r.name, email: r.email, phone: r.phone }}
                        />
                      )}
                    </div>
                  </details>
                  <RequestStatusForm requestId={r.id} status={r.status} />
                </>
              ) : null}
            </Card>
          );
        })}
      </section>

      {view === "open" ? (
        <>
          <section aria-labelledby="pending-enrollments" className="flex flex-col gap-3">
            <h2 id="pending-enrollments" className="text-lg font-bold text-brand">
              {t("requests.pendingEnrollments")}
            </h2>
            <p className="text-sm text-muted">{t("requests.pendingIntro")}</p>
            {(pending.data ?? []).length === 0 ? <EmptyState>{t("requests.none")}</EmptyState> : null}
            {(pending.data ?? []).map((e) => (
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
                      ) : null}{" "}
                      · <bdi dir="ltr">{e.course_groups?.code}</bdi>
                    </span>
                    <span className="text-muted">
                      {t("fields.fee")}:{" "}
                      {e.amount_due_lyd != null ? (
                        <bdi dir="ltr">{money(Number(e.amount_due_lyd))}</bdi>
                      ) : (
                        t("payments.feeNotSet")
                      )}
                    </span>
                  </div>
                  <span className="text-xs text-muted">{day(e.created_at)}</span>
                </div>
                <DecideEnrollmentForm enrollmentId={e.id} />
              </Card>
            ))}
          </section>

          <section aria-labelledby="new-accounts" className="flex flex-col gap-3">
            <h2 id="new-accounts" className="text-lg font-bold text-brand">
              {t("requests.newAccounts")}
            </h2>
            <p className="text-sm text-muted">{t("requests.newAccountsIntro")}</p>
            {(accounts.data ?? []).length === 0 ? <EmptyState>{t("requests.none")}</EmptyState> : null}
            {(accounts.data ?? []).map((u) => (
              <Card key={u.id} className="flex flex-col gap-3">
                <div className="flex flex-wrap items-start justify-between gap-2 text-sm">
                  <div className="flex flex-col gap-1">
                    <Link
                      href={`/admin/registration/trainees?id=${u.id}`}
                      className="text-base font-semibold"
                    >
                      {personName(u, l) ?? u.email}
                    </Link>
                    <span dir="ltr" className="text-muted">
                      {[u.email, u.phone].filter(Boolean).join(" · ")}
                    </span>
                  </div>
                  <span className="text-xs text-muted">
                    {t("trainees.joined")} {day(u.created_at)}
                  </span>
                </div>
                <EnrollForm userId={u.id} groups={groups} />
              </Card>
            ))}
          </section>
        </>
      ) : null}
    </>
  );
}
