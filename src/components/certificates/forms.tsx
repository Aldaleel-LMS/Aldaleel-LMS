"use client";

import { useTranslations } from "next-intl";
import { ActionForm } from "@/components/ui/action-form";
import { SelectInput, TextInput } from "@/components/ui/form-fields";
import { Button } from "@/components/ui/button";
import { issueCertificate, revokeCertificate } from "@/lib/certificates/actions";

export function IssueForm({
  enrollmentId,
  types,
  needsName,
}: {
  enrollmentId: string;
  /** Types this trainee does not hold yet. */
  types: ("completion" | "attendance")[];
  /** The profile has no name in either language: staff must type one. */
  needsName: boolean;
}) {
  const t = useTranslations("Certificates");
  return (
    <ActionForm action={issueCertificate} successMessage={t("issued")}>
      <input type="hidden" name="enrollment_id" value={enrollmentId} />
      <SelectInput
        name="type"
        label={t("type")}
        options={types.map((x) => ({ value: x, label: t(`types.${x}`) }))}
      />
      <details open={needsName}>
        <summary className="cursor-pointer text-sm text-brand">
          {needsName ? t("nameRequired") : t("nameOverride")}
        </summary>
        <div className="grid gap-3 pt-3 md:grid-cols-2">
          <TextInput name="holder_name_ar" label={t("nameAr")} dir="rtl" maxLength={120} />
          <TextInput name="holder_name_en" label={t("nameEn")} dir="ltr" maxLength={120} />
        </div>
      </details>
      <Button type="submit" className="self-start">
        {t("issue")}
      </Button>
    </ActionForm>
  );
}

export function RevokeForm({ id }: { id: string }) {
  const t = useTranslations("Certificates");
  return (
    <ActionForm action={revokeCertificate} successMessage={t("revokedDone")}>
      <input type="hidden" name="id" value={id} />
      <TextInput name="reason" label={t("revokeReason")} hint={t("revokeHint")} maxLength={500} required />
      <Button type="submit" variant="secondary" className="self-start text-danger">
        {t("revoke")}
      </Button>
    </ActionForm>
  );
}
