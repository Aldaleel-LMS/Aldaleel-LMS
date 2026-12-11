import type { PageProps } from "@/lib/runtime/types";
import type { Metadata } from "next";
import type { Locale } from "@/i18n/routing";
import { getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { Link } from "@/i18n/navigation";
import { displayName, requireUser } from "@/lib/auth/dal";
import { pick } from "@/lib/i18n/pick";
import { attendanceFor, myGroups, sessionsFor } from "@/lib/trainer/queries";
import { requestTime, splitSessions } from "@/lib/trainer/stats";
import { SessionList } from "@/components/trainer/session-list";
import { StatRow } from "@/components/trainer/stat-row";
import { StatusBadge } from "@/components/admin/ui";
import { EmptyState } from "@/components/ui/empty-state";
import { CourseName } from "@/components/content/course-logo";
import { OverviewSwitch, QuickActions } from "@/components/permissions/permission-views";
import { TRAINER_SECTIONS } from "@/lib/permissions/sections";

export async function generateMetadata({ params }: PageProps<"/[locale]/trainer">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Portal" });
  return { title: t("trainer") };
}

export default async function Page({ params, searchParams }: PageProps<"/[locale]/trainer">) {
  const { locale } = await params;
  const showPermissions = (await searchParams).view === "permissions";
  setRequestLocale(locale as Locale);
  const l = locale as Locale;
  const user = await requireUser(l, `/${locale}/trainer`);
  const [t, p, groups] = await Promise.all([
    getTranslations("Trainer"),
    getTranslations("Portal"),
    myGroups(user),
  ]);
  const name = displayName(user, l);
  const now = requestTime();
  const sessions = await sessionsFor(groups.map((g) => g.group_id));
  const { today, upcoming } = splitSessions(sessions, now);
  const soon = [...today, ...upcoming.slice(0, 5)];
  const marks = await attendanceFor(today.map((s) => s.id));
  const recorded = new Map<string, number>();
  for (const m of marks) recorded.set(m.session_id, (recorded.get(m.session_id) ?? 0) + 1);
  const groupCode = new Map(groups.map((g) => [g.group_id, g.code]));
  const trainees = new Map(groups.map((g) => [g.group_id, g.active_trainees]));
  const active = groups.filter((g) => g.status !== "completed");

  return (
    <>
      <div>
        <span className="text-sm text-muted">{p("trainer")}</span>
        <h1 className="text-2xl font-bold text-brand">
          {name ? p("welcome", { name }) : p("welcomeNoName")}
        </h1>
      </div>

      <OverviewSwitch base="/trainer" showPermissions={showPermissions} mainLabel="viewMainTrainer" />

      {showPermissions ? (
        <QuickActions sections={TRAINER_SECTIONS} detailsHref="/trainer/permissions" detailsLabel="seeAll" />
      ) : groups.length === 0 ? (
        <EmptyState>{t("noGroups")}</EmptyState>
      ) : (
        <>
          <StatRow
            items={[
              { label: t("stat.activeGroups"), value: active.length },
              { label: t("stat.trainees"), value: active.reduce((n, g) => n + g.active_trainees, 0) },
              { label: t("stat.sessionsToday"), value: today.length },
              { label: t("stat.upcoming"), value: upcoming.length },
            ]}
          />

          <section className="flex flex-col gap-3" aria-labelledby="soon">
            <h2 id="soon" className="text-lg font-bold text-brand">
              {t("schedule")}
            </h2>
            {soon.length === 0 ? (
              <EmptyState>{t("noUpcoming")}</EmptyState>
            ) : (
              <SessionList
                sessions={soon}
                locale={l}
                now={now}
                groupCode={groupCode}
                recorded={recorded}
                trainees={trainees}
              />
            )}
          </section>

          <section className="flex flex-col gap-3" aria-labelledby="mygroups">
            <h2 id="mygroups" className="text-lg font-bold text-brand">
              {t("myGroups")}
            </h2>
            <ul className="grid gap-3 md:grid-cols-2">
              {active.map((g) => (
                <li
                  key={g.group_id}
                  className="flex flex-col gap-1 rounded-xl border border-line bg-white p-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <Link href={`/trainer/groups/view?id=${g.group_id}`} className="font-semibold">
                      <CourseName
                        id={g.course_id}
                        slug={g.course_slug}
                        title={pick(g, "course_title", l)}
                        size="sm"
                      />
                    </Link>
                    <StatusBadge status={g.status} />
                  </div>
                  <span className="text-sm text-muted">
                    {g.code} · {t("traineesCount", { count: g.active_trainees })} ·{" "}
                    {t("sessionsDone", { done: g.sessions_done, total: g.sessions_total })}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </>
  );
}
