"use client";

import { useEffect } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ActionForm } from "@/components/ui/action-form";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox, SelectInput, TextArea, TextInput } from "@/components/ui/form-fields";
import { isLong, isSingle, SETTING_GROUPS, type SettingGroup } from "@/lib/admin/setting-keys";
import { saveSettings } from "@/lib/admin/settings";
import { answerMark, controlOf, controlValue, lookVars, type ControlKey } from "@/lib/site/appearance";
import { applyLook, savedLook } from "@/lib/site/platform";

export type Values = Record<string, { ar: string; en: string }>;

/** One group of settings, saved together. */
export function SettingsForm({ group, values }: { group: SettingGroup; values: Values }) {
  const t = useTranslations("Settings");
  const locale = useLocale() === "en" ? "en" : "ar";
  const keys: readonly string[] = SETTING_GROUPS[group];
  const styled = group === "look" || group === "exam";
  const resettable = keys.every((key) => controlOf(key));

  // Unsaved colours and fonts are only a preview: leaving the screen puts the saved ones back.
  useEffect(() => (styled ? () => applyLook(savedLook()) : undefined), [styled]);

  const preview = (form: HTMLFormElement | null) => {
    if (!styled || !form) return;
    const data = new FormData(form);
    applyLook(lookVars((key) => (keys.includes(key) ? String(data.get(key) ?? "") : values[key]?.ar)));
  };

  return (
    <Card className="flex flex-col gap-4">
      <h2 className="text-lg font-bold text-brand">{t(`group.${group}`)}</h2>
      {t.has(`hint.${group}`) ? <p className="text-sm text-muted">{t(`hint.${group}` as "hint.look")}</p> : null}
      <ActionForm action={saveSettings} successMessage={t("saved")}>
        <input type="hidden" name="group" value={group} />
        <input type="hidden" name="locale" value={locale} />
        {/* Fresh fields when the saved values change, as after going back to the defaults. */}
        <div
          key={JSON.stringify(keys.map((key) => values[key]?.[locale] ?? ""))}
          onChange={(e) => preview((e.target as HTMLElement).closest("form"))}
          className={resettable ? "grid gap-4 md:grid-cols-2" : "flex flex-col gap-4"}
        >
          {keys.map((key) => (
            <SettingField key={key} name={key} values={values} locale={locale} />
          ))}
        </div>
        {group === "exam" ? <ExamSample letters={controlValue("exam.letters", values["exam.letters"]?.ar)} /> : null}
        <div className="flex flex-wrap gap-3">
          <Button type="submit">{t("save")}</Button>
          {resettable ? (
            <Button type="submit" variant="secondary" name="reset" value="1">
              {t("reset")}
            </Button>
          ) : null}
        </div>
      </ActionForm>
    </Card>
  );
}

function SettingField({ name, values, locale }: { name: string; values: Values; locale: "ar" | "en" }) {
  const t = useTranslations("Settings");
  const label = t(`key.${name.replace(".", "_")}` as "key.contact_email");
  const control = controlOf(name);
  if (!control) {
    const Field = isLong(name) ? TextArea : TextInput;
    const dir = isSingle(name) && name !== "platform.maintenance_until" ? "ltr" : locale === "ar" ? "rtl" : "ltr";
    return <Field name={name} label={label} defaultValue={values[name]?.[locale] ?? ""} dir={dir} />;
  }
  const value = controlValue(name as ControlKey, values[name]?.ar);
  if (control.kind === "toggle") return <Checkbox name={name} label={label} defaultChecked={value === "on"} />;
  if (control.kind === "choice") {
    const options = control.options.map((o) => ({ value: o, label: t(`option.${o}` as "option.plex") }));
    return <SelectInput name={name} label={label} defaultValue={value} options={options} />;
  }
  if (control.kind === "color") return <TextInput name={name} type="color" label={label} defaultValue={value} className="h-11 w-full cursor-pointer rounded-lg border border-line bg-white p-1" />;
  return (
    <TextInput
      name={name}
      type="number"
      label={label}
      min={control.min}
      max={control.max}
      hint={t("range", { min: control.min, max: control.max })}
      defaultValue={value}
    />
  );
}

/** How a question looks with the chosen font and sizes. */
function ExamSample({ letters }: { letters: string }) {
  const t = useTranslations("Settings.sample");
  return (
    <div className="exam-text flex flex-col gap-2 rounded-lg border border-dashed border-line p-4">
      <p className="exam-question">{t("question")}</p>
      {(["a", "b"] as const).map((x, i) => (
        <p key={x} className="exam-answer rounded-lg border border-line px-3 py-2">
          <span className="text-muted">{answerMark(letters, i)}</span> {t(x)}
        </p>
      ))}
    </div>
  );
}
