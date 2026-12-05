"use client";

import { useTranslations } from "next-intl";
import { ActionForm } from "@/components/ui/action-form";
import { Checkbox, TextArea, TextInput } from "@/components/ui/form-fields";
import { Button } from "@/components/ui/button";
import { saveTrainer, setTestimonialApproval } from "@/lib/admin/actions";
import type { Tables } from "@/lib/supabase/database.types";

const SHORT = ["name", "title"] as const;
const LONG = ["certifications", "qualifications", "experience", "expertise"] as const;
const LANGS = [
  ["ar", "العربية", "rtl"],
  ["en", "English", "ltr"],
] as const;

export function TrainerForm({ trainer }: { trainer?: Tables<"trainer_profiles"> }) {
  const t = useTranslations("Admin.trainerFields");
  const f = useTranslations("Forms");
  const key = trainer?.id ?? "new";
  return (
    <ActionForm action={saveTrainer}>
      {trainer ? <input type="hidden" name="id" value={trainer.id} /> : null}
      {SHORT.map((field) => (
        <div key={field} className="grid gap-4 md:grid-cols-2">
          {LANGS.map(([lang, label, dir]) => (
            <TextInput
              key={lang}
              name={`${field}_${lang}`}
              id={`${key}-${field}-${lang}`}
              label={`${t(field)} (${label})`}
              dir={dir}
              required={field === "name" && lang === "ar"}
              defaultValue={trainer?.[`${field}_${lang}`] ?? ""}
            />
          ))}
        </div>
      ))}
      {LONG.map((field) => (
        <div key={field} className="grid gap-4 md:grid-cols-2">
          {LANGS.map(([lang, label, dir]) => (
            <TextArea
              key={lang}
              name={`${field}_${lang}`}
              id={`${key}-${field}-${lang}`}
              label={`${t(field)} (${label})`}
              dir={dir}
              rows={3}
              maxLength={2000}
              defaultValue={trainer?.[`${field}_${lang}`] ?? ""}
            />
          ))}
        </div>
      ))}
      <TextInput
        name="photo_url"
        id={`${key}-photo`}
        label={t("photo")}
        dir="ltr"
        defaultValue={trainer?.photo_url ?? ""}
      />
      <TextInput
        name="sort_order"
        id={`${key}-order`}
        label={t("order")}
        type="number"
        min={0}
        max={999}
        defaultValue={trainer?.sort_order ?? 0}
      />
      <Checkbox name="is_published" label={t("published")} defaultChecked={trainer?.is_published} />
      <Button type="submit" className="self-start">
        {f("save")}
      </Button>
    </ActionForm>
  );
}

export function TestimonialApproval({ id, approved }: { id: string; approved: boolean }) {
  const t = useTranslations("Ratings");
  return (
    <ActionForm action={setTestimonialApproval}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="approved" value={String(!approved)} />
      <Button type="submit" variant="secondary">
        {approved ? t("unpublish") : t("approve")}
      </Button>
    </ActionForm>
  );
}
