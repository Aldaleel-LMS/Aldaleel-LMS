"use client";

import { useTranslations } from "next-intl";
import { isPairs, type AnswerableQuestion } from "@/components/exams/answer-input";

type Question = AnswerableQuestion & { stem: string; flagged: boolean };

/** Every question with what was answered, before the attempt is submitted. */
export function AnswerReview({
  questions,
  onEdit,
  footer,
}: {
  questions: Question[];
  onEdit: (index: number) => void;
  footer: React.ReactNode;
}) {
  const t = useTranslations("ExamPlayer");

  const answersOf = (q: Question): string[] => {
    if (isPairs(q)) {
      return q.answers.flatMap((a) => {
        const chosen = q.matches[a.id];
        return chosen ? [`${a.label} ← ${q.targets.find((x) => x.value === chosen)?.label ?? chosen}`] : [];
      });
    }
    return q.answers.flatMap((a, i) =>
      q.selected.includes(a.id) ? [a.label || t("area", { n: i + 1 })] : [],
    );
  };

  return (
    <section className="flex flex-col gap-4 rounded-xl border border-line bg-white p-5 sm:p-6">
      <h2 className="text-lg font-bold text-brand">{t("reviewTitle")}</h2>
      <ol className="flex flex-col gap-3">
        {questions.map((q, i) => {
          const given = answersOf(q);
          return (
            <li key={q.id} className="flex flex-col gap-1 rounded-lg border border-line p-3">
              <p className="line-clamp-2">
                <span className="font-latin text-muted">{i + 1}.</span> {q.stem}
              </p>
              {given.length ? (
                given.map((line) => (
                  <p key={line} className="text-sm font-semibold">
                    {line}
                  </p>
                ))
              ) : (
                <p className="text-sm text-danger">{t("state.empty")}</p>
              )}
              <div className="flex items-center justify-between gap-2 text-sm">
                <span className="text-gold-text">{q.flagged ? `⚑ ${t("flagged")}` : ""}</span>
                <button type="button" onClick={() => onEdit(i)} className="min-h-11 text-brand underline">
                  {t("edit")}
                </button>
              </div>
            </li>
          );
        })}
      </ol>
      {footer}
    </section>
  );
}
