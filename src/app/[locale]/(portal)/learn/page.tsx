import type { Metadata } from "next";
import type { Locale } from "@/i18n/routing";
import { getFormatter, getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { displayName, hasAnyRole, requireUser } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { markNotificationsRead } from "@/lib/enrollment/actions";
import { pick } from "@/lib/i18n/pick";
import { countUpcoming } from "@/lib/enrollment/sessions";
import { NoAccess } from "@/components/portal/no-access";
import { StatTiles } from "@/components/portal/stat-tiles";
import { StatusBadge } from "@/components/admin/ui";
import { EmptyState } from "@/components/ui/empty-state";
import { Card } from "@/components/ui/card";
import { buttonStyles } from "@/components/ui/button";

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
  const [t, lt, format, supabase] = await Promise.all([
    getTranslations("Portal"),
    getTranslations("Learn"),
    getFormatter(),
    createClient(),
  ]);
  const name = displayName(user, l);
  const [{ data: enrollments }, { data: notifications }] = await Promise.all([
    supabase
      .from("enrollments")
      .select(
        "id, status, created_at, course_groups(id, code, starts_on, courses(slug, title_ar, title_en), group_sessions(starts_at))",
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
  const active = rows.filter((e) => e.status === "confirmed");
  const upcoming = countUpcoming(active.flatMap((e) => e.course_groups?.group_sessions ?? []));
  const unread = (notifications ?? []).some((n) => !n.read_at);

  return (
    <>
      <div>
        <span className="text-sm text-muted">{t("student")}</span>
        <h1 className="text-2xl font-bold text-brand">
          {name ? t("welcome", { name }) : t("welcomeNoName")}
        </h1>
      </div>
      <StatTiles
        items={[
          { key: "activeCourses", value: active.length },
          { key: "completedCourses", value: rows.filter((e) => e.status === "completed").length },
          { key: "upcomingSessions", value: upcoming },
          { key: "certificates", value: null },
        ]}
      />
      <div className="grid gap-6 lg:grid-cols-3">
        <section className="flex flex-col gap-3 lg:col-span-2">
          <h2 className="text-lg font-bold text-brand">{lt("myEnrollments")}</h2>
          {rows.length === 0 ? (
            <EmptyState>
              <span className="flex flex-col items-center gap-3">
                {lt("noEnrollments")}
                <Link href="/programs" className={buttonStyles.secondary}>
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
                      href={`/learn/enrollments/${e.id}`}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-white p-4 no-underline hover:border-brand-2"
                    >
                      <span className="flex flex-col">
                        <span className="font-semibold text-brand">
                          {g?.courses ? pick(g.courses, "title", l) : "—"}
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
