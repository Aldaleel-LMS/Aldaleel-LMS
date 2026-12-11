import type { PageProps } from "@/lib/runtime/types";
import type { Metadata } from "next";
import type { Locale } from "@/i18n/routing";
import { getFormatter, getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { Link } from "@/i18n/navigation";
import { requireUser } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { pick } from "@/lib/i18n/pick";
import { examWindow } from "@/lib/exams/window";
import { StartExamButton } from "@/components/exams/start-exam-button";
import { StatusBadge } from "@/components/admin/ui";
import { EmptyState } from "@/components/ui/empty-state";
import { buttonStyles } from "@/components/ui/button";
import { CourseName } from "@/components/content/course-logo";

export async function generateMetadata({ params }: PageProps<"/[locale]/learn/exams">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Exams" });
  return { title: t("myExams") };
}

export default async function MyExamsPage({ params }: PageProps<"/[locale]/learn/exams">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const l = locale as Locale;
  await requireUser(l, `/${locale}/learn/exams`);
  const [t, format, supabase] = await Promise.all([getTranslations("Exams"), getFormatter(), createClient()]);
  const { data } = await supabase.rpc("my_exams");
  const exams = data ?? [];
  const courseIds = [...new Set(exams.map((x) => x.course_id))];
  const { data: courses } = courseIds.length
    ? await supabase.from("courses").select("id, title_ar, title_en").in("id", courseIds)
    : { data: [] };
  const courseTitle = new Map((courses ?? []).map((c) => [c.id, pick(c, "title", l)]));
  const when = (iso: string) => format.dateTime(new Date(iso), { dateStyle: "medium", timeStyle: "short" });

  return (
    <>
      <div className="flex flex-col gap-1">
        <Link href="/learn" className="text-sm">
          {t("backToDashboard")}
        </Link>
        <h1 className="text-2xl font-bold text-brand">{t("myExams")}</h1>
      </div>
      {exams.length === 0 ? (
        <EmptyState>{t("noMyExams")}</EmptyState>
      ) : (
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
                    <span className="text-sm text-muted">
                      <CourseName id={x.course_id} title={courseTitle.get(x.course_id)} />
                    </span>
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
      )}
    </>
  );
}
