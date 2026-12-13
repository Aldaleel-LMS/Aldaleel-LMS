"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { ActionForm } from "@/components/ui/action-form";
import { TextArea } from "@/components/ui/form-fields";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { Card } from "@/components/ui/card";
import { saveQuestionAssist } from "@/lib/exams/admin-actions";
import { requestAssist, type AssistDraft } from "@/lib/translate/client";

/** How many questions one click drafts, so each batch stays small enough to review. */
const BATCH = 5;

type Item = { id: string; title: string };

/**
 * "Request translation and explanation": drafts what is missing for the given questions.
 * Nothing is saved until the admin reviews a draft and saves it.
 */
export function QuestionAssist({ questions }: { questions: Item[] }) {
  const t = useTranslations("Exams.assist");
  const [drafts, setDrafts] = useState<(Item & { draft: AssistDraft })[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<"notEnabled" | "failed" | null>(null);
  const waiting = questions.filter((q) => !drafts.some((d) => d.id === q.id));

  async function run() {
    setBusy(true);
    setError(null);
    for (const item of waiting.slice(0, BATCH)) {
      const result = await requestAssist(item.id);
      if (!result.ok) {
        setError(result.reason);
        break;
      }
      setDrafts((all) => [...all, { ...item, draft: result.draft }]);
    }
    setBusy(false);
  }

  if (questions.length === 0) return null;
  return (
    <div className="flex flex-col gap-3">
      {waiting.length > 0 ? (
        <Button variant="secondary" className="self-start" disabled={busy} onClick={() => void run()}>
          {busy ? t("working") : t("request", { count: waiting.length })}
        </Button>
      ) : null}
      {error ? <Alert tone="error">{t(error)}</Alert> : null}
      {drafts.map(({ id, title, draft }) => (
        <Card key={id} className="flex flex-col gap-3">
          <p className="text-sm font-medium" dir="auto">
            {title}
          </p>
          <p className="text-xs text-muted">{t("review")}</p>
          <ActionForm action={saveQuestionAssist}>
            <input type="hidden" name="question_id" value={id} />
            <TextArea
              id={`${id}-stem`}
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
                id={`${id}-${a.id}`}
                name={`answer_${draft.to}_${a.id}`}
                label={t("answer", { n: n + 1 })}
                dir={draft.to === "ar" ? "rtl" : "ltr"}
                rows={2}
                maxLength={1000}
                defaultValue={a.label}
              />
            ))}
            <div className="grid gap-4 md:grid-cols-2">
              <TextArea
                id={`${id}-explanation_ar`}
                name="explanation_ar"
                label={t("explanationAr")}
                dir="rtl"
                rows={5}
                maxLength={5000}
                defaultValue={draft.explanation_ar}
              />
              <TextArea
                id={`${id}-explanation_en`}
                name="explanation_en"
                label={t("explanationEn")}
                dir="ltr"
                rows={5}
                maxLength={5000}
                defaultValue={draft.explanation_en}
              />
            </div>
            <Button type="submit" className="self-start">
              {t("save")}
            </Button>
          </ActionForm>
        </Card>
      ))}
    </div>
  );
}
