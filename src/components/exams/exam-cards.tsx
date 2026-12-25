import { getFormatter, getLocale, getTranslations } from "@/lib/runtime/intl-server";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { pick } from "@/lib/i18n/pick";
import { examWindow } from "@/lib/exams/window";
import { StartExamButton } from "@/components/exams/start-exam-button";
import { StatusBadge } from "@/components/admin/ui";
import { buttonStyles } from "@/components/ui/button";
import type { Database } from "@/lib/supabase/database.types";

export type MyExam = Database["public"]["Functions"]["my_exams"]["Returns"][number];

/** The trainee's exams, each with its rules and the button that starts or resumes it. */
export async function ExamCards({ exams, courseNames }: { exams: MyExam[]; courseNames?: Record<string, string> }) {
  const [t, format, locale] = await Promise.all([getTranslations("Exams"), getFormatter(), getLocale()]);
  const l = locale as Locale;
  const when = (iso: string) => format.dateTime(new Date(iso), { dateStyle: "medium", timeStyle: "short" });
  return (
    <ul className="grid gap-4 md:grid-cols-2">
          {exams.map((x) => {
            const left = x.max_attempts === null ? null : Math.max(0, x.max_attempts - x.attempts_used);
            const win = examWindow(x.opens_at, x.closes_at);
            const canStart = !x.open_attempt && win === "open" && left !== 0 && (x.question_count ?? 0) > 0;
            return (
              <li key={x.exam_id} className="flex flex-col gap-3 rounded-xl border border-line bg-white p-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <span className="flex flex-col">
                    <span className="font-semibold text-brand">{pick(x, "title", l)}</span>
                    {courseNames?.[x.course_id] ? <span className="text-xs text-muted">{courseNames[x.course_id]}</span> : null}
                  </span>
                  <span className="rounded-full bg-brand-light px-2 py-0.5 text-xs text-brand-deep">
                    {t(`types.${x.type}` as "types.practice")}
                  </span>
                </div>
                <dl className="grid grid-cols-2 gap-2 text-sm">
                  <div>
                    <dt className="text-muted">{t("fields.questions")}</dt>
                    <dd className="font-latin">{x.question_count ?? "—"}</dd>
                  </div>
                  <div>
                    <dt className="text-muted">{t("fields.duration")}</dt>
                    <dd>{x.duration_min ? t("minutes", { count: x.duration_min }) : t("noLimit")}</dd>
                  </div>
                  <div>
                    <dt className="text-muted">{t("fields.passScore")}</dt>
                    <dd className="font-latin">{format.number(x.pass_score)}%</dd>
                  </div>
                  <div>
                    <dt className="text-muted">{t("fields.attempts")}</dt>
                    <dd>
                      {x.max_attempts === null
                        ? t("attemptsUnlimited", { used: x.attempts_used })
                        : t("attemptsOf", { used: x.attempts_used, max: x.max_attempts })}
                    </dd>
                  </div>
                </dl>
                {x.opens_at || x.closes_at ? (
                  <p className="text-xs text-muted">
                    {x.opens_at ? t("opens", { date: when(x.opens_at) }) : null}
                    {x.opens_at && x.closes_at ? " · " : null}
                    {x.closes_at ? t("closes", { date: when(x.closes_at) }) : null}
                  </p>
                ) : null}
                {x.best_score !== null ? (
                  <p className="flex items-center gap-2 text-sm">
                    {t("bestScore", { score: format.number(x.best_score) })}
                    <StatusBadge status={x.passed ? "passed" : "failed"} />
                  </p>
                ) : null}
                <div className="flex flex-wrap items-center gap-2">
                  {x.open_attempt ? (
                    <Link
                      href={`/learn/exams/attempt?attemptId=${x.open_attempt}`}
                      className={buttonStyles.primary}
                    >
                      {t("resume")}
                    </Link>
                  ) : canStart ? (
                    <StartExamButton
                      examId={x.exam_id}
                      label={x.attempts_used > 0 ? t("retake") : t("start")}
                    />
                  ) : (
                    <span className="text-sm text-muted">
                      {win === "upcoming"
                        ? t("notOpenYet")
                        : win === "closed"
                          ? t("closed")
                          : left === 0
                            ? t("noAttemptsLeft")
                            : t("notReady")}
                    </span>
                  )}
                  {x.last_attempt ? (
                    <Link
                      href={`/learn/exams/result?attemptId=${x.last_attempt}`}
                      className={buttonStyles.ghost}
                    >
                      {t("lastResult")}
                    </Link>
                  ) : null}
                </div>
              </li>
            );
          })}
    </ul>
  );
}
