"use client";

import { useId, useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import type { QuizQuestion } from "@/lib/site/content";

/** Self-check only: nothing is sent or stored. */
export function Quiz({ questions }: { questions: QuizQuestion[] }) {
  const t = useTranslations("Free");
  const id = useId();
  const [picked, setPicked] = useState<Record<number, number>>({});
  const [checked, setChecked] = useState(false);
  const score = questions.filter((x, i) => picked[i] === x.answer).length;
  const complete = questions.every((_, i) => picked[i] !== undefined);

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        setChecked(true);
      }}
    >
      {questions.map((x, i) => (
        <fieldset key={x.q} className="flex flex-col gap-2 rounded-xl border border-line bg-white p-4">
          <legend className="px-1 font-semibold">
            {i + 1}. {x.q}
          </legend>
          {x.options.map((option, n) => (
            <label key={option} className="flex min-h-11 items-center gap-3">
              <input
                type="radio"
                name={`${id}-${i}`}
                checked={picked[i] === n}
                disabled={checked}
                onChange={() => setPicked({ ...picked, [i]: n })}
              />
              <span>
                {option}
                {checked && n === x.answer ? (
                  <strong className="text-brand"> ✓ {t("correct")}</strong>
                ) : null}
                {checked && picked[i] === n && n !== x.answer ? <strong> ✗ {t("wrong")}</strong> : null}
              </span>
            </label>
          ))}
          {checked && x.why ? <p className="text-muted">{x.why}</p> : null}
        </fieldset>
      ))}
      <p role="status" className="font-semibold">
        {checked ? t("score", { score: String(score), total: String(questions.length) }) : null}
      </p>
      {checked ? (
        <Button
          className="self-start"
          onClick={() => {
            setPicked({});
            setChecked(false);
          }}
        >
          {t("retry")}
        </Button>
      ) : (
        <Button type="submit" className="self-start" disabled={!complete}>
          {t("check")}
        </Button>
      )}
    </form>
  );
}
