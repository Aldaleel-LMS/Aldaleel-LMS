"use client";

import { useLocale, useTranslations } from "next-intl";
import { ActionForm } from "@/components/ui/action-form";
import { Button } from "@/components/ui/button";
import { SelectInput, TextInput } from "@/components/ui/form-fields";
import { issueCertificate, revokeCertificate } from "@/lib/certificates/actions";

export function IssueForm({ enrollmentId, nameAr, nameEn }: { enrollmentId: string; nameAr: string; nameEn: string }) {
  const t = useTranslations("Certificates");
  const ar = useLocale() === "ar";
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
          <TextInput name={ar ? "name_ar" : "name_en"} label={t("holder")} defaultValue={ar ? nameAr : nameEn} dir={ar ? "rtl" : "ltr"} />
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
