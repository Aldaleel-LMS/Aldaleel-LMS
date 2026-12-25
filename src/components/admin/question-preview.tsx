"use client";

import { useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import type { Locale } from "@/i18n/routing";
import { pick } from "@/lib/i18n/pick";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { PlainText } from "@/components/content/plain-text";
import { AnswerInput, isPairs, type AnswerableQuestion } from "@/components/exams/answer-input";
import { ExamPicture } from "@/components/exams/exam-picture";

type Question = AnswerableQuestion & {
  stem: string;
  scenario: string | null;
  key: { id: string; label: string; match: string; area: number[] | null; correct: boolean }[];
  explanation: string | null;
  explanationImage: string | null;
};

/**
 * Opens the questions as a trainee sees them, with the key and explanation
 * underneath. Nothing answered here is saved.
 */
export function QuestionPreview({ ids, label, title = label }: { ids: string[]; label: string; title?: string }) {
  const t = useTranslations("Exams.preview");
  const locale = useLocale() as Locale;
  const dialog = useRef<HTMLDialogElement>(null);
  const [questions, setQuestions] = useState<Question[] | null>(null);
  const [failed, setFailed] = useState(false);

  async function open() {
    dialog.current?.showModal();
    setQuestions(null);
    setFailed(false);
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("question_bank")
      .select("*, question_cases(scenario_ar, scenario_en), question_answers(*)")
      .in("id", ids);
    if (error || !data) return setFailed(true);
    setQuestions(
      ids.flatMap((id) => {
        const q = data.find((row) => row.id === id);
        if (!q) return [];
        const answers = [...q.question_answers].sort((a, b) => a.sort_order - b.sort_order);
        const rows = answers.map((a) => ({
          id: a.id,
          label: pick(a, "label", locale) ?? "",
          match: pick(a, "match", locale) ?? "",
          area: a.area as number[] | null,
          correct: a.is_correct,
        }));
        const matches = [...new Set(rows.map((r) => r.match).filter(Boolean))].sort((a, b) => a.localeCompare(b));
        return [
          {
            id: q.id,
            type: q.type,
            stem: pick(q, "stem", locale) ?? "",
            scenario: q.question_cases ? pick(q.question_cases, "scenario", locale) : null,
            image: q.image_path,
            choose: Math.max(1, rows.filter((r) => r.correct).length),
            answers: rows.map(({ id: answerId, label: text, area }) => ({ id: answerId, label: text, area })),
            targets: matches.map((m) => ({ value: m, label: m })),
            matches: {},
            selected: [],
            key: rows,
            explanation: pick(q, "explanation", locale),
            explanationImage: q.explanation_image_path,
          },
        ];
      }),
    );
  }

  return (
    <>
      <button type="button" onClick={open} className="min-h-11 self-start text-sm text-brand underline">
        {label}
      </button>
      <dialog
        ref={dialog}
        aria-label={title}
        className="m-auto w-[min(48rem,calc(100vw-2rem))] rounded-xl bg-canvas p-4 text-start text-base backdrop:bg-black/40"
      >
        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-bold text-brand">{title}</h2>
            <Button variant="ghost" onClick={() => dialog.current?.close()}>
              {t("close")}
            </Button>
          </div>
          {failed ? <p className="text-sm text-danger">{t("failed")}</p> : null}
          {!questions && !failed ? <p className="text-sm text-muted">{t("loading")}</p> : null}
          {questions?.map((q, i) => (
            <PreviewCard
              key={q.id}
              q={q}
              number={questions.length > 1 ? i + 1 : null}
              onChange={(change) =>
                setQuestions((all) => all?.map((x) => (x.id === q.id ? { ...x, ...change } : x)) ?? null)
              }
            />
          ))}
        </div>
      </dialog>
    </>
  );
}

function PreviewCard({
  q,
  number,
  onChange,
}: {
  q: Question;
  number: number | null;
  onChange: (change: Partial<Question>) => void;
}) {
  const t = useTranslations("Exams.preview");
  const tp = useTranslations("ExamPlayer");
  return (
    <section className="flex flex-col gap-3 rounded-xl border border-line bg-white p-5">
      {q.scenario ? <p className="whitespace-pre-line rounded-lg bg-canvas p-4 leading-8">{q.scenario}</p> : null}
      <p className="whitespace-pre-line text-lg leading-8">
        {number ? <span className="font-latin text-muted">{number}. </span> : null}
        {q.stem}
      </p>
      {q.image && q.type !== "point_click" ? <ExamPicture path={q.image} alt={tp("picture")} /> : null}
      {q.choose > 1 && !isPairs(q) ? (
        <p className="text-sm font-semibold text-brand">{tp("chooseN", { count: q.choose })}</p>
      ) : null}
      <AnswerInput q={q} onChange={onChange} />
      <details className="rounded-lg bg-canvas p-3 text-sm">
        <summary className="cursor-pointer font-semibold text-brand">{t("showAnswer")}</summary>
        <div className="flex flex-col gap-2 pt-2">
          {q.type === "point_click" && q.image ? (
            <ExamPicture
              path={q.image}
              alt={tp("picture")}
              areas={q.key.flatMap((a, i) =>
                a.area ? [{ area: a.area, label: tp("area", { n: i + 1 }), on: false, right: a.correct }] : [],
              )}
            />
          ) : (
            <ul className="flex flex-col gap-1">
              {q.key
                .filter((a) => isPairs(q) || a.correct)
                .map((a) => (
                  <li key={a.id}>✓ {isPairs(q) ? `${a.label} ← ${a.match}` : a.label}</li>
                ))}
            </ul>
          )}
          {q.explanation ? <PlainText text={q.explanation} /> : <p className="text-muted">{t("noExplanation")}</p>}
          {q.explanationImage ? <ExamPicture path={q.explanationImage} alt={t("showAnswer")} /> : null}
        </div>
      </details>
    </section>
  );
}
