"use client";

import { useTranslations } from "next-intl";
import { ActionForm } from "@/components/ui/action-form";
import { Button } from "@/components/ui/button";
import { trainerDelete } from "@/lib/trainer/actions";

export function TrainerDeleteButton({
  table,
  id,
  redirectTo,
}: {
  table: "question_bank" | "question_answers";
  id: string;
  redirectTo?: string;
}) {
  const f = useTranslations("Forms");
  return (
    <ActionForm action={trainerDelete}>
      <input type="hidden" name="table" value={table} />
      <input type="hidden" name="id" value={id} />
      {redirectTo ? <input type="hidden" name="redirect" value={redirectTo} /> : null}
      <Button
        type="submit"
        variant="ghost"
        className="min-h-9 px-3 text-sm text-danger hover:bg-danger-light"
      >
        {f("delete")}
      </Button>
    </ActionForm>
  );
}
