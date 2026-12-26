"use client";

import { useTranslations } from "next-intl";
import { ActionForm } from "@/components/ui/action-form";
import { Button } from "@/components/ui/button";
import { SelectInput, TextInput } from "@/components/ui/form-fields";
import { issueCertificate, replaceCertificate, revokeCertificate } from "@/lib/certificates/actions";

export function IssueForm({ enrollmentId, holder }: { enrollmentId: string; holder: string }) {
  const t = useTranslations("Certificates");
  return (
    <details className="mt-2">
      <summary className="cursor-pointer font-semibold text-brand">{t("issue")}</summary>
      <ActionForm action={issueCertificate} successMessage={t("issued")} className="mt-3">
        <input type="hidden" name="enrollment_id" value={enrollmentId} />
        <div className="grid gap-4 md:grid-cols-2">
          <SelectInput
            name="type"
            label={t("type")}
            options={[
              { value: "completion", label: t("completion") },
              { value: "attendance", label: t("attendance") },
            ]}
          />
          <TextInput name="holder" label={t("holder")} hint={t("nameHint")} defaultValue={holder} dir="ltr" required />
        </div>
        <div>
          <Button type="submit">{t("issue")}</Button>
        </div>
      </ActionForm>
    </details>
  );
}

export function RevokeForm({ certificateId }: { certificateId: string }) {
  const t = useTranslations("Certificates");
  return (
    <details>
      <summary className="cursor-pointer text-sm text-danger">{t("revoke")}</summary>
      <ActionForm action={revokeCertificate} className="mt-2 md:max-w-md">
        <input type="hidden" name="certificate_id" value={certificateId} />
        <TextInput name="reason" label={t("reason")} dir="auto" required />
        <div>
          <Button type="submit" variant="secondary" className="text-danger">{t("revoke")}</Button>
        </div>
      </ActionForm>
    </details>
  );
}

/** Revokes this certificate and issues a new one, with a new number, linked to it. */
export function ReplaceForm({ certificateId, holder }: { certificateId: string; holder: string }) {
  const t = useTranslations("Certificates");
  return (
    <details>
      <summary className="cursor-pointer text-sm text-brand">{t("replace")}</summary>
      <ActionForm action={replaceCertificate} className="mt-2 md:max-w-md">
        <input type="hidden" name="certificate_id" value={certificateId} />
        <TextInput name="holder" label={t("holder")} hint={t("nameHint")} defaultValue={holder} dir="ltr" required />
        <TextInput name="reason" label={t("reason")} dir="auto" required />
        <div>
          <Button type="submit" variant="secondary">{t("replace")}</Button>
        </div>
      </ActionForm>
    </details>
  );
}
