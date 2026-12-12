import type { PageProps } from "@/lib/runtime/types";
import { notFound } from "next/navigation";
import type { Locale } from "@/i18n/routing";
import { getFormatter, getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { createClient } from "@/lib/supabase/server";
import { courseOptions, personName } from "@/lib/admin/ops-queries";
import { pick } from "@/lib/i18n/pick";
import { uuid } from "@/lib/validation/common";
import { AdminHeader, StatusBadge } from "@/components/admin/ui";
import { DeleteButton } from "@/components/admin/forms";
import {
  EnrollByEmailForm,
  EnrollmentForm,
  GroupForm,
  RecordPaymentForm,
  SessionForm,
  TrainerAssignForm,
  TrainerRemoveButton,
} from "@/components/admin/operations-forms";
import { Alert } from "@/components/ui/alert";
import { Card } from "@/components/ui/card";
import { CourseLogo } from "@/components/content/course-logo";

export default async function EditGroupPage({
  params,
  searchParams,
}: PageProps<"/[locale]/admin/groups/[id]">) {
  const { locale, id } = await params;
  setRequestLocale(locale as Locale);
  if (!uuid.safeParse(id).success) notFound();
  const l = locale as Locale;
  const sp = await searchParams;
  const supabase = await createClient();
  const [o, f, pm, format, courses, groupRes, sessions, trainers, enrollments, people] = await Promise.all([
    getTranslations("Ops"),
    getTranslations("Forms"),
    getTranslations("Payments.methods"),
    getFormatter(),
    courseOptions(l),
    supabase
      .from("course_groups")
      .select(
        "id, course_id, delivery_option_id, code, starts_on, ends_on, capacity, status, location_ar, location_en, notes_ar, notes_en, created_by, created_at, updated_at",
      )
      .eq("id", id)
      .maybeSingle(),
    supabase
      .from("group_sessions")
      .select("id, starts_at, ends_at, title_ar, title_en, location_ar, location_en")
      .eq("group_id", id)
      .order("starts_at"),
    supabase
      .from("group_trainers")
      .select("trainer_id, profiles(full_name_ar, full_name_en)")
      .eq("group_id", id),
    supabase
      .from("enrollments")
      .select(
        "*, profiles(full_name_ar, full_name_en, phone), payments(id, amount_lyd, method, status, reference)",
      )
      .eq("group_id", id)
      .order("created_at"),
    supabase.rpc("admin_list_users", { p_limit: 200 }),
  ]);
  const group = groupRes.data;
  if (!group) notFound();
  const { data: option } = group.delivery_option_id
    ? await supabase
        .from("course_delivery_options")
        .select("mode")
        .eq("id", group.delivery_option_id)
        .maybeSingle()
    : { data: null };
  const { data: links } = await supabase.rpc("group_session_links", { p_group_id: id });
  const enrolledIds = (enrollments.data ?? []).map((e) => e.user_id);
  const { data: memberships } = enrolledIds.length
    ? await supabase
        .from("organization_members")
        .select("user_id, organization_id, organizations(name_ar, name_en)")
        .in("user_id", enrolledIds)
    : { data: [] };
  const orgsOf = (userId: string) =>
    (memberships ?? [])
      .filter((x) => x.user_id === userId && x.organizations)
      .map((x) => ({ value: x.organization_id, label: pick(x.organizations!, "name", l) ?? "" }));

  const assigned = new Set((trainers.data ?? []).map((t) => t.trainer_id));
  const trainerOptions = (people.data ?? [])
    .filter((p) => p.roles.includes("trainer") && p.is_active && !assigned.has(p.id))
    .map((p) => ({ value: p.id, label: personName(p, l) ?? p.email }));
  const emailOf = new Map((people.data ?? []).map((p) => [p.id, p.email]));
  const linkOf = new Map((links ?? []).map((x) => [x.session_id, x.meeting_url]));
  const rows = enrollments.data ?? [];
  const taken = rows.filter((e) => e.status !== "cancelled").length;
  const back = `/${locale}/admin/groups/edit?id=${id}`;
  const when = (iso: string) =>
    format.dateTime(new Date(iso), { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Tripoli" });
  const money = (n: number) => format.number(n, { style: "currency", currency: "LYD" });

  return (
    <>
      <AdminHeader
        title={`${o("group")} ${group.code}`}
        logo={<CourseLogo id={group.course_id} size="sm" />}
      />
      {sp.created ? <Alert tone="success">{f("saved")}</Alert> : null}
      <p className="text-sm text-muted">{o("seats", { taken, capacity: group.capacity })}</p>

      <Card className="flex flex-col gap-3">
        <GroupForm group={group} courses={courses} mode={option?.mode} />
      </Card>

      <Card className="flex flex-col gap-4">
        <h2 className="text-lg font-bold text-brand">{o("sessions")}</h2>
        {sessions.data && sessions.data.length > 0 ? (
          <ul className="flex flex-col divide-y divide-line text-sm">
            {sessions.data.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <div className="flex flex-col">
                  <span className="font-semibold">
                    {when(s.starts_at)} –{" "}
                    {format.dateTime(new Date(s.ends_at), { timeStyle: "short", timeZone: "Africa/Tripoli" })}
                  </span>
                  <span className="text-muted">
                    {[pick(s, "title", l), pick(s, "location", l)].filter(Boolean).join(" · ")}
                    {linkOf.get(s.id) ? ` · ${o("onlineLink")}` : ""}
                  </span>
                </div>
                <DeleteButton table="group_sessions" id={s.id} redirectTo={back} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted">{o("noSessions")}</p>
        )}
        <details>
          <summary className="cursor-pointer text-sm font-semibold text-brand">{o("addSession")}</summary>
          <div className="pt-3">
            <SessionForm groupId={id} />
          </div>
        </details>
      </Card>

      <Card className="flex flex-col gap-4">
        <h2 className="text-lg font-bold text-brand">{o("trainers")}</h2>
        {trainers.data && trainers.data.length > 0 ? (
          <ul className="flex flex-col divide-y divide-line text-sm">
            {trainers.data.map((t) => (
              <li key={t.trainer_id} className="flex items-center justify-between gap-2 py-1.5">
                <span>{personName(t.profiles, l) ?? emailOf.get(t.trainer_id) ?? "—"}</span>
                <TrainerRemoveButton groupId={id} trainerId={t.trainer_id} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted">{o("noTrainers")}</p>
        )}
        <TrainerAssignForm groupId={id} trainers={trainerOptions} />
      </Card>

      <Card className="flex flex-col gap-4">
        <h2 className="text-lg font-bold text-brand">{o("enrollments")}</h2>
        {rows.length === 0 ? <p className="text-sm text-muted">{o("noEnrollments")}</p> : null}
        {rows.map((e) => {
          const paid = e.payments
            .filter((p) => p.status === "approved")
            .reduce((s, p) => s + Number(p.amount_lyd), 0);
          return (
            <section key={e.id} className="flex flex-col gap-3 rounded-lg border border-line p-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div className="flex flex-col">
                  <span className="font-semibold text-brand">{personName(e.profiles, l) ?? "—"}</span>
                  <span className="text-sm text-muted" dir="ltr">
                    {[emailOf.get(e.user_id), e.profiles?.phone].filter(Boolean).join(" · ")}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-sm">
                  <StatusBadge status={e.status} />
                  <span dir="ltr">
                    {money(paid)}
                    {e.amount_due_lyd !== null ? ` / ${money(Number(e.amount_due_lyd))}` : ""}
                  </span>
                </div>
              </div>
              {e.payments.length > 0 ? (
                <ul className="flex flex-wrap gap-2 text-xs">
                  {e.payments.map((p) => (
                    <li
                      key={p.id}
                      className="flex items-center gap-1 rounded-full border border-line px-2 py-0.5"
                    >
                      <span dir="ltr">{money(Number(p.amount_lyd))}</span> · {pm(p.method as "cash")}
                      {p.reference ? <span dir="ltr"> · {p.reference}</span> : null}
                      <StatusBadge status={p.status} />
                    </li>
                  ))}
                </ul>
              ) : null}
              <EnrollmentForm enrollment={e} orgs={orgsOf(e.user_id)} />
              {e.status !== "cancelled" ? (
                <details>
                  <summary className="cursor-pointer text-sm font-semibold text-brand">
                    {o("recordPayment")}
                  </summary>
                  <div className="pt-3">
                    <RecordPaymentForm
                      enrollmentId={e.id}
                      due={
                        e.amount_due_lyd !== null
                          ? Math.max(Number(e.amount_due_lyd) - paid, 0) || null
                          : null
                      }
                    />
                  </div>
                </details>
              ) : null}
            </section>
          );
        })}
        <EnrollByEmailForm groupId={id} />
      </Card>

      {rows.length === 0 ? (
        <DeleteButton table="course_groups" id={group.id} redirectTo={`/${locale}/admin/groups`} />
      ) : null}
    </>
  );
}
