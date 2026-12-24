"use client";

import { useLocale } from "next-intl";
import { ActionForm } from "@/components/ui/action-form";
import { Button } from "@/components/ui/button";
import { startExam } from "@/lib/exams/actions";

export function StartExamButton({ examId, label }: { examId: string; label: string }) {
  return (
    <ActionForm action={startExam}>
      <input type="hidden" name="exam_id" value={examId} />
      <input type="hidden" name="locale" value={useLocale()} />
      <Button type="submit" className="self-start">
        {label}
      </Button>
    </ActionForm>
  );
}
