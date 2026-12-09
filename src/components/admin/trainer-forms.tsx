"use client";

import { useTranslations } from "next-intl";
import { ActionForm } from "@/components/ui/action-form";
import { Checkbox, TextInput } from "@/components/ui/form-fields";
import { BilingualField, BilingualScope } from "@/components/ui/bilingual-field";
import { Button } from "@/components/ui/button";
import { saveTrainer, setTestimonialApproval } from "@/lib/admin/actions";
import type { Tables } from "@/lib/supabase/database.types";

const SHORT = ["name", "title"] as const;
const LONG = ["certifications", "qualifications", "experience", "expertise"] as const;

export type TrainerContact = Pick<Tables<"trainer_contacts">, "phone" | "email">;

export function TrainerForm({
  trainer,
  contact,
}: {
  trainer?: Tables<"trainer_profiles">;
  contact?: TrainerContact | null;
}) {
  const t = useTranslations("Admin.trainerFields");
  const f = useTranslations("Forms");
  const key = trainer?.id ?? "new";
  return (
    <ActionForm action={saveTrainer}>
      {trainer ? <input type="hidden" name="id" value={trainer.id} /> : null}
      <BilingualScope>
        {SHORT.map((field) => (
          <BilingualField
            key={field}
            name={field}
            idPrefix={key}
            label={t(field)}
            maxLength={field === "name" ? 120 : 200}
            requiredLang={field === "name" ? "ar" : undefined}
            defaultValues={{ ar: trainer?.[`${field}_ar`], en: trainer?.[`${field}_en`] }}
          />
        ))}
        <div className="grid gap-3 md:grid-cols-2">
          <TextInput
            name="phone"
            id={`${key}-phone`}
            label={t("phone")}
            hint={t("contactHint")}
            type="tel"
            dir="ltr"
            autoComplete="off"
            maxLength={30}
            defaultValue={contact?.phone ?? ""}
          />
          <TextInput
            name="email"
            id={`${key}-email`}
            label={t("email")}
            type="email"
            dir="ltr"
            autoComplete="off"
            maxLength={254}
            defaultValue={contact?.email ?? ""}
          />
        </div>
        {LONG.map((field) => (
          <BilingualField
            key={field}
            name={field}
            idPrefix={key}
            label={t(field)}
            multiline
            maxLength={2000}
            defaultValues={{ ar: trainer?.[`${field}_ar`], en: trainer?.[`${field}_en`] }}
          />
        ))}
      </BilingualScope>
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
