import type { PageProps } from "@/lib/runtime/types";
import { notFound } from "next/navigation";
import type { Locale } from "@/i18n/routing";
import { getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { Link } from "@/i18n/navigation";
import { requireUser } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { certificationOptions } from "@/lib/admin/ops-queries";
import { pick } from "@/lib/i18n/pick";
import { uuid } from "@/lib/validation/common";
import { AdminHeader, StatusBadge } from "@/components/admin/ui";
import {
  AnswerCorrectToggle,
  AnswerForm,
  QuestionForm,
  QuestionStatusButtons,
} from "@/components/admin/exam-forms";
import { TrainerDeleteButton } from "@/components/trainer/forms";
import { Alert } from "@/components/ui/alert";
import { Card } from "@/components/ui/card";

export default async function Page({ params }: PageProps<"/[locale]/trainer/questions/[id]">) {
  const { locale, id } = await params;
  setRequestLocale(locale as Locale);
  if (!uuid.safeParse(id).success) notFound();
  const l = locale as Locale;
  const user = await requireUser(l, `/${locale}/trainer/questions/edit?id=${id}`);
  const supabase = await createClient();
  const [t, e, certs, { data: q }] = await Promise.all([
    getTranslations("Trainer"),
    getTranslations("Exams"),
    certificationOptions(l),
    supabase
      .from("question_bank")
      .select("*, question_answers(*)")
      .eq("id", id)
      .eq("created_by", user.id)
      .maybeSingle(),
  ]);
  if (!q) notFound();
  const { question_answers: answers, ...question } = q;
  const sorted = [...answers].sort((a, b) => a.sort_order - b.sort_order);
  const editable = question.status === "draft" || question.status === "review";
  const back = `/${locale}/trainer/questions/edit?id=${id}`;
  const correct = sorted.filter((a) => a.is_correct).length;

  return (
    <>
      <div className="flex flex-col gap-1">
        <Link href="/trainer/questions" className="text-sm">
          {t("nav.questions")}
        </Link>
        <div className="flex flex-wrap items-center gap-3">
          <AdminHeader title={e("question")} />
          <StatusBadge status={question.status} />
        </div>
      </div>
      {editable ? (
        <Alert tone="info">{t("questions.proposeNote")}</Alert>
      ) : (
        <Alert tone="info">{t("questions.lockedNote")}</Alert>
      )}

      <Card className="flex flex-col gap-4">
        <h2 className="text-lg font-bold text-brand">{e("answers")}</h2>
        {sorted.length === 0 ? (
          <p className="text-sm text-muted">{e("noAnswers")}</p>
        ) : (
          <ol className="flex flex-col divide-y divide-line text-sm">
            {sorted.map((a) => (
              <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span className="flex items-center gap-2">
                  <span
                    aria-label={a.is_correct ? e("fields.isCorrect") : e("fields.wrong")}
                    className={a.is_correct ? "font-bold text-teal" : "text-muted"}
                  >
                    {a.is_correct ? "✓" : "✗"}
                  </span>
                  <span>{pick(a, "label", l)}</span>
                </span>
                {editable ? (
                  <span className="flex gap-1">
                    <AnswerCorrectToggle id={a.id} correct={a.is_correct} />
                    <TrainerDeleteButton table="question_answers" id={a.id} redirectTo={back} />
                  </span>
                ) : null}
              </li>
            ))}
          </ol>
        )}
        {editable && sorted.length < 6 ? (
          <AnswerForm questionId={id} nextOrder={(sorted.at(-1)?.sort_order ?? 0) + 1} />
        ) : null}
        <p className="text-xs text-muted">{e("approvalRule", { count: sorted.length, correct })}</p>
        {editable ? <QuestionStatusButtons id={id} status={question.status} proposer /> : null}
      </Card>

      {editable ? (
        <Card className="flex flex-col gap-4">
          <h2 className="text-lg font-bold text-brand">{e("details")}</h2>
          <QuestionForm question={question} certifications={certs} base="trainer" />
        </Card>
      ) : null}

      {question.status === "draft" ? (
        <TrainerDeleteButton table="question_bank" id={id} redirectTo={`/${locale}/trainer/questions`} />
      ) : null}
    </>
  );
}
