import type { PageProps } from "@/lib/runtime/types";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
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
import { uuid } from "@/lib/validation/common";

export async function generateMetadata({ params }: PageProps<"/[locale]/learn/course">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Trainee" });
  return { title: t("courseExams") };
}

export default async function CourseExamsPage({ params }: PageProps<"/[locale]/learn/course">) {
  const { locale, id } = await params;
  setRequestLocale(locale as Locale);
  const l = locale as Locale;
  await requireUser(l, `/${locale}/learn/course?id=${id}`);
  if (!uuid.safeParse(id).success) notFound();
  const [t, td, format, supabase] = await Promise.all([
    getTranslations("Exams"),
    getTranslations("Trainee"),
    getFormatter(),
    createClient(),
  ]);
  const [{ data }, { data: course }] = await Promise.all([
    supabase.rpc("my_exams"),
    supabase.from("courses").select("id, title_ar, title_en").eq("id", id).maybeSingle(),
  ]);
  if (!course) notFound();
  const exams = (data ?? []).filter((x) => x.course_id === id);
  const when = (iso: string) => format.dateTime(new Date(iso), { dateStyle: "medium", timeStyle: "short" });

  return (
    <>
      <div className="flex flex-col gap-1">
        <Link href="/learn" className="text-sm">
          {td("title")}
        </Link>
        <h1 className="text-2xl font-bold text-brand">{pick(course, "title", l)}</h1>
        <p className="text-sm text-muted">{td("courseExams")}</p>
      </div>
      {exams.length === 0 ? (
        <EmptyState>{td("noExams")}</EmptyState>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {exams.map((x) => {
            const left = x.max_attempts === null ? null : Math.max(0, x.max_attempts - x.attempts_used);
            const win = examWindow(x.opens_at, x.closes_at);
            const canStart = !x.open_attempt && win === "open" && left !== 0 && (x.question_count ?? 0) > 0;
            return (
              <li key={x.exam_id} className="flex flex-col gap-3 rounded-xl border border-line bg-white p-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <span className="font-semibold text-brand">{pick(x, "title", l)}</span>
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
