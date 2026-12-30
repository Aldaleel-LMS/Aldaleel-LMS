"use client";

import { useTranslations } from "next-intl";
import { ActionForm } from "@/components/ui/action-form";
import { SelectInput, TextInput } from "@/components/ui/form-fields";
import { Button } from "@/components/ui/button";
import { saveGroup } from "@/lib/admin/actions";
import { GROUP_STATUSES } from "@/lib/validation/group";
import type { Tables } from "@/lib/supabase/database.types";

export function GroupForm({
  courseId,
  group,
  trainers,
  defaultTrainerId = "",
}: {
  courseId: string;
  group?: Pick<Tables<"course_groups">, "id" | "code" | "starts_on" | "ends_on" | "capacity" | "status"> & { trainerId: string };
  trainers: { value: string; label: string }[];
  /** The trainer a new group starts with. */
  defaultTrainerId?: string;
}) {
  const t = useTranslations("Admin.groups");
  return (
    <ActionForm action={saveGroup} resetOnSuccess={!group}>
      {group ? null : <p className="text-sm text-muted">{t("autoCode")}</p>}
      <input type="hidden" name="course_id" value={courseId} />
      {group ? <input type="hidden" name="id" value={group.id} /> : null}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
        <SelectInput
          name="trainer_id"
          label={t("trainer")}
          defaultValue={group?.trainerId ?? defaultTrainerId}
          options={[{ value: "", label: t("chooseTrainer") }, ...trainers]}
        />
        <TextInput name="starts_on" type="date" label={t("startsOn")} dir="ltr" defaultValue={group?.starts_on ?? ""} />
        <TextInput name="ends_on" type="date" label={t("endsOn")} dir="ltr" defaultValue={group?.ends_on ?? ""} />
        <TextInput name="capacity" type="number" min={1} max={1000} label={t("capacity")} defaultValue={group?.capacity ?? 25} required />
        <SelectInput
          name="status"
          label={t("status")}
          defaultValue={group?.status ?? "open"}
          options={GROUP_STATUSES.map((s) => ({ value: s, label: t(`state.${s}`) }))}
        />
      </div>
      <Button type="submit" variant="secondary" className="self-start">
        {group ? t("save") : t("add")}
      </Button>
    </ActionForm>
  );
}
