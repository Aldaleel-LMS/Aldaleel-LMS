"use client";

import { useTranslations } from "next-intl";
import { ActionForm } from "@/components/ui/action-form";
import { TextInput } from "@/components/ui/form-fields";
import { Button } from "@/components/ui/button";
import { reportTransfer } from "@/lib/enrollment/actions";

export function TransferForm({
  enrollmentId,
  suggested,
}: {
  enrollmentId: string;
  suggested: number | null;
}) {
  const t = useTranslations("Learn");
  return (
    <ActionForm action={reportTransfer} resetOnSuccess successMessage={t("transferSent")}>
      <input type="hidden" name="enrollment_id" value={enrollmentId} />
      <div className="grid gap-4 md:grid-cols-2">
        <TextInput
          name="amount_lyd"
          type="number"
          min={0.01}
          step="0.01"
          dir="ltr"
          required
          label={t("amount")}
          defaultValue={suggested ?? ""}
        />
        <TextInput name="paid_on" type="date" dir="ltr" label={t("paidOn")} />
      </div>
      <TextInput name="reference" dir="ltr" required maxLength={120} label={t("reference")} />
      <TextInput name="payer_note" maxLength={1000} label={t("note")} />
      <Button type="submit" className="self-start">
        {t("submitTransfer")}
      </Button>
    </ActionForm>
  );
}
