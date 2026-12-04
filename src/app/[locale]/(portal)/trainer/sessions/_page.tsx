import type { PageProps } from "@/lib/runtime/types";
import type { Metadata } from "next";
import type { Locale } from "@/i18n/routing";
import { getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { requireUser } from "@/lib/auth/dal";
import { attendanceFor, myGroups, sessionsFor } from "@/lib/trainer/queries";
import { requestTime, splitSessions } from "@/lib/trainer/stats";
import { SessionList } from "@/components/trainer/session-list";
import { EmptyState } from "@/components/ui/empty-state";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/trainer/sessions">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Trainer.nav" });
  return { title: t("sessions") };
}

export default async function Page({ params }: PageProps<"/[locale]/trainer/sessions">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const l = locale as Locale;
  const user = await requireUser(l, `/${locale}/trainer/sessions`);
  const [t, groups] = await Promise.all([getTranslations("Trainer"), myGroups(user)]);
  const now = requestTime();
  const sessions = await sessionsFor(groups.map((g) => g.group_id));
  const { today, upcoming, past } = splitSessions(sessions, now);
  const marks = await attendanceFor([...today, ...past].map((s) => s.id));
  const recorded = new Map<string, number>();
  for (const m of marks) recorded.set(m.session_id, (recorded.get(m.session_id) ?? 0) + 1);
  const common = {
    locale: l,
    now,
    groupCode: new Map(groups.map((g) => [g.group_id, g.code])),
    trainees: new Map(groups.map((g) => [g.group_id, g.active_trainees])),
    recorded,
  };
  const sections = [
    { key: "today", label: t("sessions.today"), rows: today },
    { key: "upcoming", label: t("sessions.upcoming"), rows: upcoming },
    { key: "past", label: t("sessions.past"), rows: past },
  ];

  return (
    <>
      <h1 className="text-2xl font-bold text-brand">{t("nav.sessions")}</h1>
      {sessions.length === 0 ? (
        <EmptyState>{t("sessions.none")}</EmptyState>
      ) : (
        sections.map((s) => (
          <section key={s.key} className="flex flex-col gap-3" aria-labelledby={`s-${s.key}`}>
            <h2 id={`s-${s.key}`} className="text-lg font-bold text-brand">
              {s.label}
            </h2>
            {s.rows.length === 0 ? (
              <p className="text-sm text-muted">{t("sessions.noneHere")}</p>
            ) : (
              <SessionList sessions={s.rows} {...common} />
            )}
          </section>
        ))
      )}
    </>
  );
}
