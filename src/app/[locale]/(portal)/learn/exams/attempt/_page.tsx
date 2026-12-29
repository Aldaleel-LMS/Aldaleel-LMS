import type { PageProps } from "@/lib/runtime/types";
import { ProtectContent } from "@/components/learning/protect-content";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import type { Locale } from "@/i18n/routing";
import { getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { requireUser } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { pick } from "@/lib/i18n/pick";
import type { OpenQuestion } from "@/components/exams/paper";
import { uuid } from "@/lib/validation/common";
import { ExamPlayer, type PlayerQuestion } from "@/components/exams/exam-player";
import { PlainText } from "@/components/content/plain-text";

type Props = PageProps<"/[locale]/learn/exams/attempt/[attemptId]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "ExamPlayer" });
  return { title: t("title") };
}

export default async function AttemptPage({ params }: Props) {
  const { locale, attemptId } = await params;
  setRequestLocale(locale as Locale);
  const l = locale as Locale;
  await requireUser(l, `/${locale}/learn/exams/attempt?attemptId=${attemptId}`);
  if (!uuid.safeParse(attemptId).success) notFound();
  const supabase = await createClient();
  // RLS: only the trainee's own attempt (or staff) comes back.
  const { data: attempt } = await supabase
    .from("exam_attempts")
    .select("id, status, deadline_at, exams(title_ar, title_en, instructions_ar, instructions_en, duration_min)")
    .eq("id", attemptId)
    .maybeSingle();
  if (!attempt) notFound();
  const result = `/${locale}/learn/exams/result?attemptId=${attemptId}`;
  if (attempt.status !== "in_progress") redirect(result);

  const { data: rows, error } = await supabase.rpc("attempt_paper", { p_attempt_id: attemptId });
  // Closed while loading (deadline passed): it has just been graded.
  if (error?.hint === "attempt_closed") redirect(result);
  if (error || !rows) notFound();

  const questions: PlayerQuestion[] = (rows as unknown as OpenQuestion[]).map((r) => ({
    id: r.id,
    type: r.type,
    stem: pick(r, "stem", l) ?? "",
    scenario: pick(r, "scenario", l),
    image: r.image_path,
    choose: Math.max(1, r.choose),
    answers: (r.answers ?? []).map((a) => ({ id: a.id, label: pick(a, "label", l) ?? "", area: a.area })),
    // The value saved is the match's own text; either language is accepted when grading.
    targets: (r.targets ?? []).map((m) => ({ value: m.ar ?? m.en ?? "", label: (l === "ar" ? m.ar ?? m.en : m.en ?? m.ar) ?? "" })),
    matches: r.matches,
    selected: r.selected,
    flagged: r.flagged,
  }));
  const exam = attempt.exams;
  const instructions = exam ? pick(exam, "instructions", l) : null;

  return (
    <>
      <ProtectContent />
      {instructions ? (
        <details className="rounded-xl border border-line bg-white p-4 text-sm">
          <summary className="cursor-pointer font-semibold text-brand">
            {(await getTranslations("ExamPlayer"))("instructions")}
          </summary>
          <div className="pt-2">
            <PlainText text={instructions} />
          </div>
        </details>
      ) : null}
      <ExamPlayer
        attemptId={attemptId}
        title={exam ? (pick(exam, "title", l) ?? "") : ""}
        questions={questions}
        deadline={attempt.deadline_at}
        serverNow={new Date().toISOString()}
        minutes={exam?.duration_min ?? null}
      />
    </>
  );
}
