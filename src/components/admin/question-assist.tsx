"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { ActionForm } from "@/components/ui/action-form";
import { TextArea } from "@/components/ui/form-fields";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { Card } from "@/components/ui/card";
import { saveQuestionAssist } from "@/lib/exams/admin-actions";
import { requestAssist, type AssistDraft, type AssistMode } from "@/lib/translate/client";

export type AssistItem = { id: string; title: string; translate: boolean; explain: boolean };

const MODES: AssistMode[] = ["translate", "explain"];

/**
 * Two separate requests, translation and explanation, for the chosen questions.
 * Nothing is saved until the admin reviews a draft and saves it.
 */
export function QuestionAssist({ questions, selected }: { questions: AssistItem[]; selected: string[] }) {
  const t = useTranslations("Exams.assist");
  const [drafts, setDrafts] = useState<{ key: string; id: string; title: string; draft: AssistDraft }[]>([]);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [error, setError] = useState<"notEnabled" | "failed" | null>(null);
  const eligible = (mode: AssistMode) =>
    questions.filter((q) => q[mode] && selected.includes(q.id) && !drafts.some((d) => d.key === `${mode}-${q.id}`));

  async function run(mode: AssistMode) {
    const items = eligible(mode);
    setError(null);
    for (const [done, item] of items.entries()) {
      setProgress({ done, total: items.length });
      const result = await requestAssist(item.id, mode);
      if (!result.ok) {
        setError(result.reason);
        break;
      }
      const key = `${mode}-${item.id}`;
      setDrafts((all) => [...all, { key, id: item.id, title: item.title, draft: result.draft }]);
    }
    setProgress(null);
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        {MODES.map((mode) => (
          <Button
            key={mode}
            variant="secondary"
            disabled={progress !== null || eligible(mode).length === 0}
            onClick={() => void run(mode)}
          >
            {t(mode, { count: eligible(mode).length })}
          </Button>
        ))}
        {progress ? (
          <span role="status" className="text-sm text-muted">
            {t("working", { done: progress.done + 1, total: progress.total })}
          </span>
        ) : null}
      </div>
      {error ? <Alert tone="error">{t(error)}</Alert> : null}
      {drafts.map(({ key, id, title, draft }) => (
        <Card key={key} className="flex flex-col gap-3">
          <p className="text-sm font-medium" dir="auto">
            {title}
          </p>
          <p className="text-xs text-muted">{t("review")}</p>
          <ActionForm action={saveQuestionAssist}>
            <input type="hidden" name="question_id" value={id} />
            {draft.mode === "translate" ? (
              <>
                <TextArea
                  id={`${key}-stem`}
                  name={`stem_${draft.to}`}
                  label={t("stem")}
                  dir={draft.to === "ar" ? "rtl" : "ltr"}
                  rows={3}
                  maxLength={5000}
                  defaultValue={draft.stem}
                />
                {draft.answers.map((a, n) => (
                  <TextArea
                    key={a.id}
                    id={`${key}-${a.id}`}
                    name={`answer_${draft.to}_${a.id}`}
                    label={t("answer", { n: n + 1 })}
                    dir={draft.to === "ar" ? "rtl" : "ltr"}
                    rows={2}
                    maxLength={1000}
                    defaultValue={a.label}
                  />
                ))}
              </>
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                <TextArea
                  id={`${key}-ar`}
                  name="explanation_ar"
                  label={t("explanationAr")}
                  dir="rtl"
                  rows={5}
                  maxLength={5000}
                  defaultValue={draft.explanation_ar}
                />
                <TextArea
                  id={`${key}-en`}
                  name="explanation_en"
                  label={t("explanationEn")}
                  dir="ltr"
                  rows={5}
                  maxLength={5000}
                  defaultValue={draft.explanation_en}
                />
              </div>
            )}
            <Button type="submit" className="self-start">
              {t("save")}
            </Button>
          </ActionForm>
        </Card>
      ))}
    </div>
  );
}
