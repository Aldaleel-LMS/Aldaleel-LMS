"use client";

import { useTranslations } from "next-intl";
import { ActionForm } from "@/components/ui/action-form";
import { TextArea } from "@/components/ui/form-fields";
import { Button } from "@/components/ui/button";
import { savePathway } from "@/lib/admin/actions";
import type { PathwayCode } from "@/lib/site/content";
import { PATHWAY_FIELDS, pathwayKey } from "@/lib/site/pathway-fields";

export function PathwayForm({
  code,
  values,
}: {
  code: PathwayCode;
  values: Record<string, { value_ar: string | null; value_en: string | null }>;
}) {
  const t = useTranslations("Admin.pathwayFields");
  const f = useTranslations("Forms");
  return (
    <ActionForm action={savePathway}>
      <input type="hidden" name="code" value={code} />
      {PATHWAY_FIELDS.map((field) => {
        const v = values[pathwayKey(code, field)];
        return (
          <fieldset key={field} className="flex flex-col gap-2 rounded-lg border border-line p-4">
            <legend className="px-1 font-semibold text-brand">{t(field)}</legend>
            <div className="grid gap-4 md:grid-cols-2">
              <TextArea
                name={`${field}:ar`}
                id={`${code}-${field}-ar`}
                label="العربية"
                dir="rtl"
                rows={3}
                maxLength={5000}
                defaultValue={v?.value_ar ?? ""}
              />
              <TextArea
                name={`${field}:en`}
                id={`${code}-${field}-en`}
                label="English"
                dir="ltr"
                rows={3}
                maxLength={5000}
                defaultValue={v?.value_en ?? ""}
              />
            </div>
          </fieldset>
        );
      })}
      <Button type="submit" className="self-start">
        {f("save")}
      </Button>
    </ActionForm>
  );
}
