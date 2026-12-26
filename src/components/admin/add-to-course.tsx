"use client";

import { useTranslations } from "next-intl";
import { ActionForm } from "@/components/ui/action-form";
import { Button } from "@/components/ui/button";
import { SelectInput, TextInput } from "@/components/ui/form-fields";
import { addToCourse } from "@/lib/registration/actions";

export type Choice = { value: string; label: string };

/** Course, trainer, fee and date for the users ticked in the table. */
export function AddToCourse({ users, courses, trainers }: { users: string[]; courses: Choice[]; trainers: Choice[] }) {
  const t = useTranslations("Registration");
  const today = new Date().toISOString().slice(0, 10);
  return (
    <div className="rounded-xl border border-line bg-white p-4">
      <h3 className="mb-2 font-bold text-brand">{t("addToCourse")}</h3>
      <p className="mb-3 text-sm text-muted">{users.length ? t("chosen", { count: users.length }) : t("choose")}</p>
      {users.length ? (
        <ActionForm action={addToCourse} successMessage={t("added")}>
          <input type="hidden" name="users" value={users.join(",")} />
          <div className="grid gap-4 md:grid-cols-2">
            <SelectInput name="course_id" label={t("course")} options={courses} />
            <SelectInput name="trainer_id" label={t("trainer")} options={[{ value: "", label: t("noTrainer") }, ...trainers]} />
            <TextInput name="fee" type="number" min="1" step="0.01" label={t("fee")} dir="ltr" required />
            <TextInput name="date" type="date" label={t("date")} defaultValue={today} dir="ltr" required />
          </div>
          <p className="text-sm text-muted">{t("period")}</p>
          <div>
            <Button type="submit">{t("addToCourse")}</Button>
          </div>
        </ActionForm>
      ) : null}
    </div>
  );
}
