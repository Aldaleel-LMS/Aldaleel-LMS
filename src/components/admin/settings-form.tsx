"use client";

import { useLocale, useTranslations } from "next-intl";
import { ActionForm } from "@/components/ui/action-form";
import { Button } from "@/components/ui/button";
import { TextArea, TextInput } from "@/components/ui/form-fields";
import { isLong, isSingle, SETTING_GROUPS, type SettingGroup } from "@/lib/admin/setting-keys";
import { saveSettings } from "@/lib/admin/settings";

export type Values = Record<string, { ar: string; en: string }>;

/** One group of settings, saved together. */
export function SettingsForm({ group, values }: { group: SettingGroup; values: Values }) {
  const t = useTranslations("Settings");
  const locale = useLocale() === "en" ? "en" : "ar";
  return (
    <details className="rounded-xl border border-line bg-white p-4">
      <summary className="cursor-pointer font-semibold text-brand">{t(`group.${group}`)}</summary>
      <ActionForm action={saveSettings} successMessage={t("saved")} className="mt-4">
        <input type="hidden" name="group" value={group} />
        <input type="hidden" name="locale" value={locale} />
        <div className="flex flex-col gap-4">
          {SETTING_GROUPS[group].map((key) => {
            const label = t(`key.${key.replace(".", "_")}` as "key.contact_email");
            const Field = isLong(key) ? TextArea : TextInput;
            const dir = isSingle(key) ? "ltr" : locale === "ar" ? "rtl" : "ltr";
            return <Field key={key} name={key} label={label} defaultValue={values[key]?.[locale] ?? ""} dir={dir} />;
          })}
        </div>
        <div>
          <Button type="submit">{t("save")}</Button>
        </div>
      </ActionForm>
    </details>
  );
}
