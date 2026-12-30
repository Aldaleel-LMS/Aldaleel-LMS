"use client";

import { useTranslations } from "next-intl";
import { MatchBoard } from "@/components/exams/match-board";
import { answerMark } from "@/lib/site/appearance";
import { ExamPicture } from "@/components/exams/exam-picture";

export type AnswerableQuestion = {
  id: string;
  type: string;
  image: string | null;
  choose: number;
  answers: { id: string; label: string; area: number[] | null }[];
  targets: { value: string; label: string }[];
  matches: Record<string, string>;
  selected: string[];
};

export const isPairs = (q: { type: string }) => q.type === "matching" || q.type === "enhanced_matching";

/** The controls a trainee answers with, one kind per question type. */
export function AnswerInput({
  q,
  letters = "latin",
  onChange,
}: {
  q: AnswerableQuestion;
  /** How answers are marked: A, أ, 1 or nothing. */
  letters?: string;
  onChange: (change: { selected?: string[]; matches?: Record<string, string> }) => void;
}) {
  const t = useTranslations("ExamPlayer");
  const multi = q.choose > 1;
  const choose = (id: string) => {
    const selected = !multi ? [id] : q.selected.includes(id) ? q.selected.filter((x) => x !== id) : [...q.selected, id];
    onChange({ selected });
  };

  if (isPairs(q)) {
    return (
      <MatchBoard items={q.answers} targets={q.targets} value={q.matches} onChange={(matches) => onChange({ matches })} />
    );
  }
  if (q.type === "point_click" && q.image) {
    return (
      <ExamPicture
        path={q.image}
        alt={t("picture")}
        areas={q.answers.flatMap((a, i) =>
          a.area
            ? [{ area: a.area, label: t("area", { n: i + 1 }), on: q.selected.includes(a.id), pick: () => choose(a.id) }]
            : [],
        )}
      />
    );
  }
  if (q.type === "pulldown") {
    return (
      <select
        aria-label={t("answers")}
        value={q.selected[0] ?? ""}
        onChange={(e) => onChange({ selected: e.target.value ? [e.target.value] : [] })}
        className="min-h-12 rounded-lg border border-line bg-white px-3"
      >
        <option value="">{t("pickOne")}</option>
        {q.answers.map((a) => (
          <option key={a.id} value={a.id}>
            {a.label}
          </option>
        ))}
      </select>
    );
  }
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="sr-only">{t("answers")}</legend>
      {q.answers.map((a, i) => {
        const on = q.selected.includes(a.id);
        return (
          <label
            key={a.id}
            className={`flex min-h-12 cursor-pointer items-start gap-3 rounded-lg border p-3 ${
              on ? "border-brand bg-brand-light" : "border-line hover:border-brand-2"
            }`}
          >
            <input
              type={multi ? "checkbox" : "radio"}
              name={`q-${q.id}`}
              checked={on}
              onChange={() => choose(a.id)}
              className="mt-1 size-4 accent-brand"
            />
            <span className="exam-answer">
              <span className="font-latin text-muted">{answerMark(letters, i)}</span> {a.label}
            </span>
          </label>
        );
      })}
    </fieldset>
  );
}
