import type { PageProps } from "@/lib/runtime/types";
import { ProtectContent } from "@/components/learning/protect-content";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import type { Locale } from "@/i18n/routing";
import { getFormatter, getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { Link } from "@/i18n/navigation";
import { requireUser } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { pick } from "@/lib/i18n/pick";
import { uuid } from "@/lib/validation/common";
import { ReviewItem } from "@/components/exams/review-item";
import type { ReviewQuestion } from "@/components/exams/paper";
import { Card } from "@/components/ui/card";
import { ResultNav } from "@/components/exams/result-nav";

type Props = PageProps<"/[locale]/learn/exams/attempt/[attemptId]/result">;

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
  const { data } = exam?.allow_review
    ? await supabase.rpc("attempt_result", { p_attempt_id: attemptId })
    : { data: null };
  const review = data as unknown as ReviewQuestion[] | null;
  const right = (review ?? []).filter((r) => r.is_correct).length;
  const empty = (review ?? []).filter((r) => r.selected.length === 0 && Object.keys(r.matches).length === 0).length;

  return (
    <>
      <ProtectContent />
      <div className="flex flex-col gap-1">
        <Link href="/learn" className="text-sm">
          {t("back")}
        </Link>
        <h1 className="text-2xl font-bold text-brand">{exam ? pick(exam, "title", l) : t("title")}</h1>
      </div>

      <ResultNav />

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
        {review ? (
          <span className="flex flex-wrap gap-3 text-sm">
            <span>{t("rightOf", { right, total: review.length })}</span>
            <span className="text-danger">{t("wrongCount", { count: review.length - right - empty })}</span>
            <span className="text-muted">{t("emptyCount", { count: empty })}</span>
          </span>
        ) : null}
        {a.auto_submitted ? <span className="text-sm text-gold-text">{t("autoSubmitted")}</span> : null}
        {a.submitted_at ? (
          <span className="text-xs text-muted">
            {format.dateTime(new Date(a.submitted_at), { dateStyle: "medium", timeStyle: "short" })}
          </span>
        ) : null}
      </Card>

      {review ? (
        <section className="flex flex-col gap-4">
          <h2 className="text-lg font-bold text-brand">{t("review")}</h2>
          <ol className="flex flex-col gap-4">
            {review.map((r, i) => (
              <ReviewItem key={r.id} q={r} number={i + 1} locale={l} />
            ))}
          </ol>
        </section>
      ) : (
        <p className="text-sm text-muted">{t("noReview")}</p>
      )}

      <ResultNav />
    </>
  );
}
