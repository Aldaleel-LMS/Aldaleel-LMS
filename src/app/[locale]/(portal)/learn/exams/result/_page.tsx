import type { PageProps } from "@/lib/runtime/types";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import type { Locale } from "@/i18n/routing";
import { getFormatter, getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { Link } from "@/i18n/navigation";
import { requireUser } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { pick } from "@/lib/i18n/pick";
import { uuid } from "@/lib/validation/common";
import { PlainText } from "@/components/content/plain-text";
import { Card } from "@/components/ui/card";
import { buttonStyles } from "@/components/ui/button";

type Props = PageProps<"/[locale]/learn/exams/attempt/[attemptId]/result">;
type Answer = { id: string; label_ar: string | null; label_en: string | null; is_correct: boolean };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "ExamResult" });
  return { title: t("title") };
}

export default async function ResultPage({ params }: Props) {
  const { locale, attemptId } = await params;
  setRequestLocale(locale as Locale);
  const l = locale as Locale;
  const user = await requireUser(l, `/${locale}/learn/exams/result?attemptId=${attemptId}`);
  if (!uuid.safeParse(attemptId).success) notFound();
  const supabase = await createClient();
  const [t, format] = await Promise.all([getTranslations("ExamResult"), getFormatter()]);
  // Grades an attempt whose time ran out before we read it.
  await supabase.rpc("my_exams");
  const { data: a } = await supabase
    .from("exam_attempts")
    .select(
      "id, user_id, attempt_no, status, score, passed, submitted_at, auto_submitted, exams(title_ar, title_en, pass_score, allow_review)",
    )
    .eq("id", attemptId)
    .maybeSingle();
  if (!a || a.user_id !== user.id) notFound();
  if (a.status === "in_progress") redirect(`/${locale}/learn/exams/attempt/?attemptId=${attemptId}`);
  const exam = a.exams;
  const { data: review } = exam?.allow_review
    ? await supabase.rpc("attempt_review", { p_attempt_id: attemptId })
    : { data: null };
  const right = (review ?? []).filter((r) => r.is_correct).length;

  return (
    <>
      <div className="flex flex-col gap-1">
        <Link href="/learn/exams" className="text-sm">
          {t("back")}
        </Link>
        <h1 className="text-2xl font-bold text-brand">{exam ? pick(exam, "title", l) : t("title")}</h1>
      </div>

      <Card className="flex flex-col items-start gap-3">
        <span className="text-sm text-muted">{t("attempt", { n: a.attempt_no })}</span>
        <span className="font-latin text-4xl font-bold text-brand">{format.number(a.score ?? 0)}%</span>
        <span
          className={`rounded-full px-3 py-1 text-sm font-semibold ${
            a.passed ? "bg-teal-light text-[#0B6466]" : "bg-danger-light text-danger"
          }`}
        >
          {a.passed ? `✓ ${t("passed")}` : `✗ ${t("notPassed")}`}
        </span>
        {exam ? (
          <span className="text-sm text-muted">
            {t("passMark", { score: format.number(exam.pass_score) })}
          </span>
        ) : null}
        {review ? <span className="text-sm">{t("rightOf", { right, total: review.length })}</span> : null}
        {a.auto_submitted ? <span className="text-sm text-gold-text">{t("autoSubmitted")}</span> : null}
        {a.submitted_at ? (
          <span className="text-xs text-muted">
            {format.dateTime(new Date(a.submitted_at), { dateStyle: "medium", timeStyle: "short" })}
          </span>
        ) : null}
        <Link href="/learn/exams" className={buttonStyles.secondary}>
          {t("back")}
        </Link>
      </Card>

      {review ? (
        <section className="flex flex-col gap-4">
          <h2 className="text-lg font-bold text-brand">{t("review")}</h2>
          <ol className="flex flex-col gap-4">
            {review.map((r) => {
              const answers = (r.answers as Answer[] | null) ?? [];
              const explanation = pick(r, "explanation", l);
              return (
                <li
                  key={r.question_id}
                  className="flex flex-col gap-3 rounded-xl border border-line bg-white p-5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <p className="whitespace-pre-line">
                      <span className="font-latin text-muted">{r.pos}.</span> {pick(r, "stem", l)}
                    </p>
                    <span className={r.is_correct ? "shrink-0 text-teal" : "shrink-0 text-danger"}>
                      {r.is_correct ? `✓ ${t("right")}` : `✗ ${t("wrong")}`}
                    </span>
                  </div>
                  <ul className="flex flex-col gap-1.5 text-sm">
                    {answers.map((ans) => {
                      const mine = r.selected.includes(ans.id);
                      return (
                        <li
                          key={ans.id}
                          className={`flex items-start gap-2 rounded-lg border px-3 py-2 ${
                            ans.is_correct
                              ? "border-teal bg-teal-light"
                              : mine
                                ? "border-danger bg-danger-light"
                                : "border-line"
                          }`}
                        >
                          <span className="w-4 shrink-0">{ans.is_correct ? "✓" : mine ? "✗" : ""}</span>
                          <span className="flex-1">{pick(ans, "label", l)}</span>
                          {mine ? <span className="text-xs text-muted">{t("yourAnswer")}</span> : null}
                          {ans.is_correct ? (
                            <span className="text-xs text-[#0B6466]">{t("correctAnswer")}</span>
                          ) : null}
                        </li>
                      );
                    })}
                  </ul>
                  {explanation ? (
                    <div className="rounded-lg bg-canvas p-3 text-sm">
                      <span className="font-semibold">{t("explanation")}</span>
                      <PlainText text={explanation} />
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ol>
        </section>
      ) : (
        <p className="text-sm text-muted">{t("noReview")}</p>
      )}
    </>
  );
}
