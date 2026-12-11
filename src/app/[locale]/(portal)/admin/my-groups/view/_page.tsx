import type { PageProps } from "@/lib/runtime/types";
import { notFound } from "next/navigation";
import type { Locale } from "@/i18n/routing";
import { getFormatter, getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { Link } from "@/i18n/navigation";
import { requireUser } from "@/lib/auth/dal";
import { pick } from "@/lib/i18n/pick";
import { uuid } from "@/lib/validation/common";
import {
  attendanceFor,
  examResults,
  findGroup,
  materialsFor,
  roster,
  sessionsFor,
} from "@/lib/trainer/queries";
import { attendanceRate, groupSummary, lessonPercent, requestTime, TRIPOLI } from "@/lib/trainer/stats";
import { ProgressBar } from "@/components/learning/progress-bar";
import { SessionList } from "@/components/trainer/session-list";
import { StatRow } from "@/components/trainer/stat-row";
import { MaterialForm, TrainerDeleteButton } from "@/components/trainer/forms";
import { StatusBadge, Table } from "@/components/admin/ui";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { CourseLogo } from "@/components/content/course-logo";

export default async function Page({ params }: PageProps<"/[locale]/admin/my-groups/[id]">) {
  const { locale, id } = await params;
  setRequestLocale(locale as Locale);
  if (!uuid.safeParse(id).success) notFound();
  const l = locale as Locale;
  const user = await requireUser(l, `/${locale}/admin/my-groups/view?id=${id}`);
  const group = await findGroup(user, id);
  if (!group) notFound();

  const [t, format, people, results, sessions, materials] = await Promise.all([
    getTranslations("Trainer"),
    getFormatter(),
    roster(id),
    examResults(id),
    sessionsFor([id]),
    materialsFor([id]),
  ]);
  const now = requestTime();
  const marks = await attendanceFor(sessions.map((s) => s.id));
  const recorded = new Map<string, number>();
  for (const m of marks) recorded.set(m.session_id, (recorded.get(m.session_id) ?? 0) + 1);
  const summary = groupSummary(people);
  const nameOf = new Map(people.map((r) => [r.enrollment_id, pick(r, "full_name", l) ?? t("unnamed")]));
  const pct = (v: number | null) => (v === null ? null : `${v}%`);
  const exams = new Map<string, { title: string; pass: number; rows: typeof results }>();
  for (const r of results) {
    const e = exams.get(r.exam_id) ?? { title: pick(r, "title", l) ?? "", pass: r.pass_score, rows: [] };
    e.rows.push(r);
    exams.set(r.exam_id, e);
  }
  const back = `/${locale}/admin/my-groups/view?id=${id}`;

  return (
    <>
      <div className="flex flex-col gap-1">
        <Link href="/admin/my-groups" className="text-sm">
          {t("nav.groups")}
        </Link>
        <div className="flex flex-wrap items-center gap-3">
          <CourseLogo id={group.course_id} slug={group.course_slug} size="md" />
          <h1 className="text-2xl font-bold text-brand">
            {pick(group, "course_title", l)} · <span className="font-latin">{group.code}</span>
          </h1>
          <StatusBadge status={group.status} />
        </div>
      </div>

      <StatRow
        items={[
          { label: t("stat.trainees"), value: summary.trainees },
          { label: t("report.avgProgress"), value: pct(summary.avgProgress) },
          { label: t("report.attendanceRate"), value: pct(summary.attendanceRate) },
          { label: t("report.passRate"), value: pct(summary.passRate) },
        ]}
      />

      <section className="flex flex-col gap-3" aria-labelledby="trainees">
        <h2 id="trainees" className="text-lg font-bold text-brand">
          {t("group.trainees")}
        </h2>
        {people.length === 0 ? (
          <EmptyState>{t("group.noTrainees")}</EmptyState>
        ) : (
          <Table
            head={[t("col.name"), t("col.progress"), t("col.attendance"), t("col.exams"), t("col.best")]}
          >
            {people.map((r) => {
              const progress = lessonPercent(r);
              const rate = attendanceRate(r);
              return (
                <tr key={r.enrollment_id}>
                  <td className="px-4 py-3 font-semibold">{nameOf.get(r.enrollment_id)}</td>
                  <td className="px-4 py-3">
                    {progress === null ? (
                      "—"
                    ) : (
                      <div className="flex min-w-32 items-center gap-2">
                        <ProgressBar percent={progress} label={t("col.progress")} />
                        <span className="font-latin text-xs">{progress}%</span>
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <span className="font-latin">{rate === null ? "—" : `${rate}%`}</span>
                    <span className="block text-xs text-muted">
                      {t("group.marks", {
                        present: r.present,
                        late: r.late,
                        absent: r.absent,
                        excused: r.excused,
                      })}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-latin">
                    {r.exams_taken === 0
                      ? "—"
                      : t("group.passedOf", { passed: r.exams_passed, taken: r.exams_taken })}
                  </td>
                  <td className="px-4 py-3 font-latin">{r.best_score === null ? "—" : `${r.best_score}%`}</td>
                </tr>
              );
            })}
          </Table>
        )}
      </section>

      <section className="flex flex-col gap-3" aria-labelledby="sessions">
        <h2 id="sessions" className="text-lg font-bold text-brand">
          {t("nav.sessions")}
        </h2>
        {sessions.length === 0 ? (
          <EmptyState>{t("sessions.none")}</EmptyState>
        ) : (
          <SessionList
            sessions={sessions}
            locale={l}
            now={now}
            groupCode={new Map([[id, group.code]])}
            recorded={recorded}
            trainees={new Map([[id, group.active_trainees]])}
          />
        )}
      </section>

      <section className="flex flex-col gap-3" aria-labelledby="results">
        <h2 id="results" className="text-lg font-bold text-brand">
          {t("group.examResults")}
        </h2>
        {exams.size === 0 ? (
          <EmptyState>{t("group.noResults")}</EmptyState>
        ) : (
          [...exams.entries()].map(([examId, e]) => (
            <Card key={examId} className="flex flex-col gap-3">
              <h3 className="font-semibold">
                {e.title}{" "}
                <span className="text-sm font-normal text-muted">
                  · {t("group.passMark", { score: e.pass })}
                </span>
              </h3>
              <Table
                head={[
                  t("col.name"),
                  t("col.attempts"),
                  t("col.best"),
                  t("col.result"),
                  t("col.lastSubmitted"),
                ]}
              >
                {e.rows.map((r) => (
                  <tr key={r.enrollment_id}>
                    <td className="px-4 py-3">{nameOf.get(r.enrollment_id) ?? t("unnamed")}</td>
                    <td className="px-4 py-3 font-latin">{r.attempts}</td>
                    <td className="px-4 py-3 font-latin">
                      {r.best_score === null ? "—" : `${r.best_score}%`}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={r.passed ? "passed" : "failed"} />
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {r.last_submitted_at
                        ? format.dateTime(new Date(r.last_submitted_at), {
                            dateStyle: "medium",
                            timeStyle: "short",
                            timeZone: TRIPOLI,
                          })
                        : "—"}
                    </td>
                  </tr>
                ))}
              </Table>
            </Card>
          ))
        )}
        <p className="text-xs text-muted">{t("group.gradesNote")}</p>
      </section>

      <section className="flex flex-col gap-3" aria-labelledby="materials">
        <h2 id="materials" className="text-lg font-bold text-brand">
          {t("nav.materials")}
        </h2>
        {materials.length === 0 ? (
          <EmptyState>{t("materials.none")}</EmptyState>
        ) : (
          <ul className="flex flex-col divide-y divide-line rounded-xl border border-line bg-white text-sm">
            {materials.map((m) => (
              <li key={m.id} className="flex flex-wrap items-center justify-between gap-2 p-3">
                <div className="flex min-w-0 flex-col">
                  <a href={m.url} target="_blank" rel="noopener noreferrer" className="font-semibold">
                    {pick(m, "title", l)}
                  </a>
                  {pick(m, "description", l) ? (
                    <span className="text-muted">{pick(m, "description", l)}</span>
                  ) : null}
                  {m.is_visible ? null : (
                    <span className="text-xs text-gold-text">{t("materials.hidden")}</span>
                  )}
                </div>
                <TrainerDeleteButton table="group_materials" id={m.id} redirectTo={back} />
              </li>
            ))}
          </ul>
        )}
        <details>
          <summary className="cursor-pointer text-sm font-semibold text-brand">{t("materials.add")}</summary>
          <Card className="mt-3">
            <MaterialForm groupId={id} />
          </Card>
        </details>
      </section>
    </>
  );
}
