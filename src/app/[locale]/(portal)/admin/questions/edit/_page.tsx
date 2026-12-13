import type { PageProps } from "@/lib/runtime/types";
import { notFound } from "next/navigation";
import type { Locale } from "@/i18n/routing";
import { isAdmin } from "@/lib/auth/dal";
import TrainerQuestionEdit from "./_trainer";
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

export default async function QuestionPage({
  params,
  searchParams,
}: PageProps<"/[locale]/admin/questions/[id]">) {
  const { locale, id } = await params;
  // A trainer without the admin role works on the questions they proposed (staff approve them).
  if (!(await isAdmin())) return <TrainerQuestionEdit params={params} searchParams={searchParams} />;
  setRequestLocale(locale as Locale);
  if (!uuid.safeParse(id).success) notFound();
  const l = locale as Locale;
  const supabase = await createClient();
  const [t, courses, { data: q }, { count: usedIn }] = await Promise.all([
    getTranslations("Exams"),
    courseOptions(l),
    supabase.from("question_bank").select("*, question_answers(*)").eq("id", id).maybeSingle(),
    supabase.from("exam_questions").select("exam_id", { count: "exact", head: true }).eq("question_id", id),
  ]);
  if (!q) notFound();
  const { question_answers: answers, ...question } = q;
  const sorted = [...answers].sort((a, b) => a.sort_order - b.sort_order);
  const locked = question.status === "approved" || question.status === "archived";
  const back = `/${locale}/admin/questions/edit?id=${id}`;
  const correct = sorted.filter((a) => a.is_correct).length;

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
        {locked ? <Alert tone="info">{t("lockedNote")}</Alert> : null}
        {sorted.length === 0 ? (
          <p className="text-sm text-muted">{t("noAnswers")}</p>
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
                  <span>{pick(a, "label", l)}</span>
                </span>
                {locked ? null : (
                  <span className="flex gap-1">
                    <AnswerCorrectToggle id={a.id} correct={a.is_correct} />
                    <DeleteButton table="question_answers" id={a.id} redirectTo={back} />
                  </span>
                )}
              </li>
            ))}
          </ol>
        )}
        {!locked && sorted.length < 6 ? (
          <AnswerForm translate questionId={id} nextOrder={(sorted.at(-1)?.sort_order ?? 0) + 1} />
        ) : null}
        <p className="text-xs text-muted">{t("approvalRule", { count: sorted.length, correct })}</p>
        <QuestionStatusButtons id={id} status={question.status} />
      </Card>

      <Card className="flex flex-col gap-4">
        <h2 className="text-lg font-bold text-brand">{t("details")}</h2>
        <QuestionForm question={question} courses={courses} />
      </Card>

      {(usedIn ?? 0) === 0 ? (
        <DeleteButton table="question_bank" id={id} redirectTo={`/${locale}/admin/questions`} />
      ) : (
        <p className="text-sm text-muted">{t("usedIn", { count: usedIn ?? 0 })}</p>
      )}
    </>
  );
}
