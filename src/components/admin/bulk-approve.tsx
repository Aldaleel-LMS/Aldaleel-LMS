"use client";

import { useTranslations } from "next-intl";
import { ActionForm } from "@/components/ui/action-form";
import { Button } from "@/components/ui/button";
import { approveQuestions } from "@/lib/exams/admin-actions";

/** Approves, in one step, every complete draft / in-review question the list shows. */
export function BulkApproveQuestions({ ids, incomplete }: { ids: string[]; incomplete: number }) {
  const t = useTranslations("Exams.bulkApprove");
  if (ids.length === 0 && incomplete === 0) return null;
  return (
    <ActionForm action={approveQuestions} successMessage={t("done")}>
      {ids.map((id) => (
        <input key={id} type="hidden" name="question_ids" value={id} />
      ))}
      <div className="flex flex-wrap items-center gap-3 rounded-lg bg-brand-light px-3 py-2 text-sm">
        {ids.length > 0 ? (
          <Button type="submit">{t("button", { count: ids.length })}</Button>
        ) : null}
        <span className="text-muted">
          {t("hint")}
          {incomplete > 0 ? ` ${t("incomplete", { count: incomplete })}` : ""}
        </span>
      </div>
    </ActionForm>
  );
}
