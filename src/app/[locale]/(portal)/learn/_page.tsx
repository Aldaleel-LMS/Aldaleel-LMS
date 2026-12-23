import type { PageProps } from "@/lib/runtime/types";
import type { Metadata } from "next";
import type { Locale } from "@/i18n/routing";
import { getFormatter, getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { Link } from "@/i18n/navigation";
import { displayName, hasAnyRole, requireUser } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { markNotificationsRead } from "@/lib/enrollment/actions";
import { pick } from "@/lib/i18n/pick";
import { countUpcoming, nextSessions } from "@/lib/enrollment/sessions";
import { progressPercent } from "@/lib/learning/outline";
import { ProgressBar } from "@/components/learning/progress-bar";
import { NoAccess } from "@/components/portal/no-access";
import { StatTiles } from "@/components/portal/stat-tiles";
import { StatusBadge } from "@/components/admin/ui";
import { EmptyState } from "@/components/ui/empty-state";
import { Card } from "@/components/ui/card";
import { buttonStyles } from "@/components/ui/button";
import { CourseLogo, CourseName } from "@/components/content/course-logo";

export async function generateMetadata({ params }: PageProps<"/[locale]/learn">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Portal" });
  return { title: t("student") };
}

export default async function Page({ params }: PageProps<"/[locale]/learn">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const l = locale as Locale;
  const user = await requireUser(l, `/${locale}/learn`);
  if (!hasAnyRole(user, ["student"])) return <NoAccess roles={user.roles} />;
  const [t, lt, lg, format, supabase] = await Promise.all([
    getTranslations("Portal"),
    getTranslations("Learn"),
    getTranslations("Learning"),
    getFormatter(),
    createClient(),
  ]);
  const name = displayName(user, l);
  const [{ data: enrollments }, { data: notifications }] = await Promise.all([
    supabase
      .from("enrollments")
      .select(
        "id, status, created_at, course_groups(id, code, starts_on, courses(id, slug, title_ar, title_en, description_ar, description_en), group_sessions(id, starts_at, ends_at, title_ar, title_en))",
      )
      .eq("user_id", user.id)
      .order("created_at", { ascending: false }),
    supabase
      .from("notifications")
      .select("id, title_ar, title_en, body_ar, body_en, link, read_at, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(10),
  ]);
  const rows = enrollments ?? [];
  const certCount =
    rows.length === 0
      ? 0
      : ((
          await supabase
            .from("issued_certificates")
            .select("id", { count: "exact", head: true })
            .is("revoked_at", null)
            .in(
              "enrollment_id",
              rows.map((e) => e.id),
            )
        ).count ?? 0);
  const active = rows.filter((e) => e.status === "confirmed");
  const upcoming = countUpcoming(active.flatMap((e) => e.course_groups?.group_sessions ?? []));
  // Courses the trainee can open: confirmed or completed registrations, one entry per course.
  const courses = new Map<string, { id: string; slug: string; title: string; brief: string | null }>();
  for (const e of rows) {
    const c = e.course_groups?.courses;
    if (c && (e.status === "confirmed" || e.status === "completed") && !courses.has(c.id)) {
      courses.set(c.id, {
        id: c.id,
        slug: c.slug,
        title: pick(c, "title", l) ?? "",
        brief: pick(c, "description", l),
      });
    }
  }
  const { data: progress } = courses.size
    ? await supabase.rpc("my_course_progress", { p_course_ids: [...courses.keys()] })
    : { data: [] };
  const progressBy = new Map((progress ?? []).map((p) => [p.course_id, p]));
  const sessions = nextSessions(
    active.flatMap((e) =>
      (e.course_groups?.group_sessions ?? []).map((s) => ({
        ...s,
        course: e.course_groups?.courses ? pick(e.course_groups.courses, "title", l) : null,
        enrollmentId: e.id,
      })),
    ),
    5,
  );
  const unread = (notifications ?? []).some((n) => !n.read_at);

  return (
    <>
      <div>
        <h1 className="text-2xl font-bold text-brand">{lg("myCourses")}</h1>
        <p className="text-sm text-muted">
          {name ? `${t("welcome", { name })} · ` : ""}
          {lg("paidOnly")}
        </p>
      </div>
      <section className="flex flex-col gap-3">
        {courses.size === 0 ? (
          <EmptyState>{lg("noCourses")}</EmptyState>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {[...courses.values()].map((c) => {
              const p = progressBy.get(c.id);
              const percent = progressPercent(p?.completed ?? 0, p?.total ?? 0);
              return (
                <li key={c.id}>
                  <Link
                    href={`/learn/courses/view?slug=${c.slug}`}
                    className="flex h-full flex-col gap-3 rounded-xl border border-line bg-white p-4 no-underline hover:border-brand-2"
                  >
                    <span className="flex items-center gap-3 font-semibold text-brand">
                      <CourseLogo id={c.id} slug={c.slug} size="sm" />
                      {c.title}
                    </span>
                    {c.brief ? <span className="line-clamp-2 text-sm text-muted">{c.brief}</span> : null}
                    {p && p.total > 0 ? (
                      <>
                        <ProgressBar percent={percent} label={lg("progress", { percent })} />
                        <span className="text-xs text-muted">
                          {lg("lessonsDone", { done: p.completed, total: p.total })}
                        </span>
                      </>
                    ) : (
                      <span className="text-xs text-muted">{lg("noLessons")}</span>
                    )}
                    <span className="mt-auto rounded-lg bg-brand px-4 py-3 text-center font-semibold text-white">
                      {lg("followUp")}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>
      <StatTiles
        items={[
          { key: "activeCourses", value: active.length },
          { key: "completedCourses", value: rows.filter((e) => e.status === "completed").length },
          { key: "upcomingSessions", value: upcoming },
          { key: "certificates", value: certCount },
        ]}
      />
      <div className="flex flex-wrap gap-2">
        <Link href="/learn/exams" className={buttonStyles.secondary}>
          {lg("myExams")}
        </Link>
        <Link href="/learn/receipts" className={buttonStyles.secondary}>
          {lg("myReceipts")}
        </Link>
        <Link href="/learn/certificates" className={buttonStyles.secondary}>
          {lg("myCertificates")}
        </Link>
        <Link href="/learn/tutor" className={buttonStyles.secondary}>
          {lg("tutor")}
        </Link>
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2" />
        <Card className="flex flex-col gap-3 self-start">
          <h2 className="text-lg font-bold text-brand">{lg("upcoming")}</h2>
          {sessions.length === 0 ? (
            <p className="text-sm text-muted">{lg("noUpcoming")}</p>
          ) : (
            <ul className="flex flex-col divide-y divide-line text-sm">
              {sessions.map((s) => (
                <li key={s.id} className="py-2">
                  <Link
                    href={`/learn/enrollments/view?id=${s.enrollmentId}`}
                    className="flex flex-col gap-0.5 text-ink no-underline"
                  >
                    <span className="font-semibold">{pick(s, "title", l) ?? s.course}</span>
                    {pick(s, "title", l) && s.course ? <span className="text-muted">{s.course}</span> : null}
                    <time dateTime={s.starts_at} className="text-xs text-muted">
                      {format.dateTime(new Date(s.starts_at), { dateStyle: "medium", timeStyle: "short" })}
                    </time>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <section className="flex flex-col gap-3 lg:col-span-2">
          <h2 className="text-lg font-bold text-brand">{lt("myEnrollments")}</h2>
          {rows.length === 0 ? (
            <EmptyState>
              <span className="flex flex-col items-center gap-3">
                {lt("noEnrollments")}
                <Link href="/courses" className={buttonStyles.secondary}>
                  {lt("browse")}
                </Link>
              </span>
            </EmptyState>
          ) : (
            <ul className="flex flex-col gap-2">
              {rows.map((e) => {
                const g = e.course_groups;
                return (
                  <li key={e.id}>
                    <Link
                      href={`/learn/enrollments/view?id=${e.id}`}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-white p-4 no-underline hover:border-brand-2"
                    >
                      <span className="flex flex-col">
                        <span className="font-semibold text-brand">
                          {g?.courses ? (
                            <CourseName
                              id={g.courses.id}
                              slug={g.courses.slug}
                              title={pick(g.courses, "title", l)}
                              size="sm"
                            />
                          ) : (
                            "—"
                          )}
                        </span>
                        <span className="text-sm text-muted">
                          {lt("group", { code: g?.code ?? "" })}
                          {g?.starts_on
                            ? ` · ${format.dateTime(new Date(g.starts_on), { dateStyle: "medium" })}`
                            : ""}
                        </span>
                      </span>
                      <StatusBadge status={e.status} />
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
        <Card className="flex flex-col gap-3 self-start">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-bold text-brand">{lt("notifications")}</h2>
            {unread ? (
              <form action={markNotificationsRead}>
                <button type="submit" className="text-sm text-brand underline">
                  {lt("markRead")}
                </button>
              </form>
            ) : null}
          </div>
          {(notifications ?? []).length === 0 ? (
            <p className="text-sm text-muted">{lt("noNotifications")}</p>
          ) : (
            <ul className="flex flex-col divide-y divide-line text-sm">
              {(notifications ?? []).map((n) => {
                const body = (
                  <>
                    <span className={n.read_at ? "" : "font-semibold"}>{pick(n, "title", l)}</span>
                    {pick(n, "body", l) ? <span className="text-muted">{pick(n, "body", l)}</span> : null}
                    <time dateTime={n.created_at} className="text-xs text-muted">
                      {format.dateTime(new Date(n.created_at), { dateStyle: "medium", timeStyle: "short" })}
                    </time>
                  </>
                );
                return (
                  <li key={n.id} className="py-2">
                    {n.link ? (
                      <Link href={n.link} className="flex flex-col gap-0.5 text-ink no-underline">
                        {body}
                      </Link>
                    ) : (
                      <span className="flex flex-col gap-0.5">{body}</span>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
