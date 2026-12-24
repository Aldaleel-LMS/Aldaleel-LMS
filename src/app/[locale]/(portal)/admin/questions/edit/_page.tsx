import type { PageProps } from "@/lib/runtime/types";
import { notFound } from "next/navigation";
import type { Locale } from "@/i18n/routing";
import { getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { Link } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/server";
import { courseOptions } from "@/lib/admin/ops-queries";
import { pick } from "@/lib/i18n/pick";
import { uuid } from "@/lib/validation/common";
import { AdminHeader, StatusBadge } from "@/components/admin/ui";
import { DeleteButton } from "@/components/admin/forms";
import {
  AnswerCorrectToggle,
  AnswerForm,
  QuestionForm,
  QuestionStatusButtons,
} from "@/components/admin/exam-forms";
import { Alert } from "@/components/ui/alert";
import { Card } from "@/components/ui/card";
import { QuestionAssist } from "@/components/admin/question-assist";
import { needsExplanation, needsTranslation } from "@/lib/exams/missing";
import { AreaPicker } from "@/components/admin/question-image";
import { isMatching, maxAnswers } from "@/lib/validation/exams";

export default async function QuestionPage({
  params,
}: PageProps<"/[locale]/admin/questions/[id]">) {
  const { locale, id } = await params;
  setRequestLocale(locale as Locale);
  if (!uuid.safeParse(id).success) notFound();
  const l = locale as Locale;
  const supabase = await createClient();
  const [t, courses, { data: q }, { count: usedIn }, { data: cases }] = await Promise.all([
    getTranslations("Exams"),
    courseOptions(l),
    supabase.from("question_bank").select("*, question_answers(*)").eq("id", id).maybeSingle(),
    supabase.from("exam_questions").select("exam_id", { count: "exact", head: true }).eq("question_id", id),
    supabase.from("question_cases").select("id, title").order("title"),
  ]);
  if (!q) notFound();
  const { question_answers: answers, ...question } = q;
  const sorted = [...answers].sort((a, b) => a.sort_order - b.sort_order);
  const locked = question.status === "approved" || question.status === "archived";
  const back = `/${locale}/admin/questions/edit?id=${id}`;
  const correct = sorted.filter((a) => a.is_correct).length;
  const pairs = isMatching(question.type);
  const areas = sorted.flatMap((a) =>
    a.area ? [{ area: a.area.map(Number), correct: a.is_correct, label: pick(a, "label", l) ?? "" }] : [],
  );

  return (
    <>
      <div className="flex flex-col gap-1">
        <Link href="/admin/questions" className="text-sm">
          {t("questionBank")}
        </Link>
        <div className="flex flex-wrap items-center gap-3">
          <AdminHeader title={t("question")} />
          <StatusBadge status={question.status} />
        </div>
      </div>

      {question.status !== "archived" && sorted.length > 0 && (needsTranslation(q) || needsExplanation(q)) ? (
        <QuestionAssist
          selected={[id]}
          questions={[
            {
              id,
              title: pick(question, "stem", l) ?? "",
              translate: needsTranslation(q),
              explain: correct > 0 && needsExplanation(q),
            },
          ]}
        />
      ) : null}

      <Card className="flex flex-col gap-4">
        <h2 className="text-lg font-bold text-brand">{t("answers")}</h2>
        <p className="text-sm text-muted">{t(`typeHelp.${question.type}` as "typeHelp.single")}</p>
        {locked ? <Alert tone="info">{t("lockedNote")}</Alert> : null}
        {sorted.length === 0 ? (
          <p className="text-sm text-muted">{t("noAnswersYet")}</p>
        ) : (
          <ol className="flex flex-col divide-y divide-line text-sm">
            {sorted.map((a) => (
              <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span className="flex items-center gap-2">
                  <span
                    aria-label={a.is_correct ? t("fields.isCorrect") : t("fields.wrong")}
                    className={a.is_correct ? "font-bold text-teal" : "text-muted"}
                  >
                    {a.is_correct ? "✓" : "✗"}
                  </span>
                  <span>
                    {pick(a, "label", l)}
                    {pairs ? <> ↔ {pick(a, "match", l)}</> : null}
                  </span>
                </span>
                {locked ? null : (
                  <span className="flex gap-1">
                    {pairs ? null : <AnswerCorrectToggle id={a.id} correct={a.is_correct} />}
                    <DeleteButton table="question_answers" id={a.id} redirectTo={back} />
                  </span>
                )}
              </li>
            ))}
          </ol>
        )}
        {question.type === "point_click" && question.image_path && (locked || sorted.length >= 10) ? (
          <AreaPicker path={question.image_path} areas={areas} alt={t("fields.image")} />
        ) : null}
        {!locked && sorted.length < maxAnswers(question.type) ? (
          <AnswerForm
            questionId={id}
            nextOrder={(sorted.at(-1)?.sort_order ?? 0) + 1}
            type={question.type}
            imagePath={question.image_path}
            areas={areas}
          />
        ) : null}
        <p className="text-xs text-muted">{t("answerCount", { count: sorted.length, correct })}</p>
        <QuestionStatusButtons id={id} status={question.status} />
      </Card>

      <Card className="flex flex-col gap-4">
        <h2 className="text-lg font-bold text-brand">{t("details")}</h2>
        <QuestionForm
          key={question.updated_at}
          question={question}
          courses={courses}
          cases={(cases ?? []).map((c) => ({ value: c.id, label: c.title }))}
        />
      </Card>

      {(usedIn ?? 0) === 0 ? (
        <DeleteButton table="question_bank" id={id} redirectTo={`/${locale}/admin/questions`} />
      ) : (
        <p className="text-sm text-muted">{t("usedIn", { count: usedIn ?? 0 })}</p>
      )}
    </>
  );
}
