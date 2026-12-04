"use client";

import { useTranslations } from "next-intl";
import { ActionForm } from "@/components/ui/action-form";
import { Checkbox, SelectInput, TextArea, TextInput } from "@/components/ui/form-fields";
import { Button } from "@/components/ui/button";
import { saveMaterial, trainerDelete } from "@/lib/trainer/actions";
import type { Tables } from "@/lib/supabase/database.types";

export function MaterialForm({
  groupId,
  groups,
  material,
}: {
  /** Fixed group (group page); otherwise pick from `groups`. */
  groupId?: string;
  groups?: { value: string; label: string }[];
  material?: Tables<"group_materials">;
}) {
  const t = useTranslations("Trainer.materials");
  const f = useTranslations("Forms");
  const fixed = material?.group_id ?? groupId;
  return (
    <ActionForm action={saveMaterial} resetOnSuccess={!material}>
      {material ? <input type="hidden" name="id" value={material.id} /> : null}
      {fixed ? (
        <input type="hidden" name="group_id" value={fixed} />
      ) : (
        <SelectInput name="group_id" label={t("group")} options={groups ?? []} />
      )}
      <div className="grid gap-4 md:grid-cols-2">
        <TextInput
          name="title_ar"
          label={t("titleAr")}
          dir="rtl"
          maxLength={200}
          defaultValue={material?.title_ar}
        />
        <TextInput
          name="title_en"
          label={t("titleEn")}
          dir="ltr"
          maxLength={200}
          defaultValue={material?.title_en}
        />
      </div>
      <TextInput
        name="url"
        label={t("url")}
        hint={t("urlHint")}
        dir="ltr"
        inputMode="url"
        maxLength={1000}
        defaultValue={material?.url}
      />
      <div className="grid gap-4 md:grid-cols-2">
        <TextArea
          name="description_ar"
          label={t("descriptionAr")}
          dir="rtl"
          rows={2}
          maxLength={1000}
          defaultValue={material?.description_ar ?? ""}
        />
        <TextArea
          name="description_en"
          label={t("descriptionEn")}
          dir="ltr"
          rows={2}
          maxLength={1000}
          defaultValue={material?.description_en ?? ""}
        />
      </div>
      <Checkbox name="is_visible" label={t("visible")} defaultChecked={material?.is_visible ?? true} />
      <Button type="submit" className="self-start">
        {material ? f("save") : t("add")}
      </Button>
    </ActionForm>
  );
}

export function TrainerDeleteButton({
  table,
  id,
  redirectTo,
}: {
  table: "group_materials" | "question_bank" | "question_answers";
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
