"use client";

import { useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { ActionForm } from "@/components/ui/action-form";
import { Button } from "@/components/ui/button";
import { SelectInput, TextInput } from "@/components/ui/form-fields";
import { addToCourse } from "@/lib/registration/actions";

export type Choice = { value: string; label: string };
/** What the system manager set for a course. */
export type CoursePrice = { price: number | null; firstPercent: number | null };

/** Course, trainer and date for the users ticked in the table; the fee is the course's price. */
export function AddToCourse({
  users,
  courses,
  trainers,
  prices,
}: {
  users: string[];
  courses: Choice[];
  trainers: Choice[];
  prices: Record<string, CoursePrice>;
}) {
  const t = useTranslations("Registration");
  const format = useFormatter();
  const today = new Date().toISOString().slice(0, 10);
  const [course, setCourse] = useState(courses[0]?.value ?? "");
  const chosen = prices[course];
  const money = (n: number) => format.number(n, { style: "currency", currency: "LYD" });
  return (
    <div className="rounded-xl border border-line bg-white p-4">
      <h3 className="mb-2 font-bold text-brand">{t("addToCourse")}</h3>
      <p className="mb-3 text-sm text-muted">{users.length ? t("chosen", { count: users.length }) : t("choose")}</p>
      {users.length ? (
        <ActionForm action={addToCourse} successMessage={t("added")}>
          <input type="hidden" name="users" value={users.join(",")} />
          <div className="grid gap-4 md:grid-cols-2">
            <SelectInput
              name="course_id"
              label={t("course")}
              options={courses}
              value={course}
              onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setCourse(e.target.value)}
            />
            <SelectInput name="trainer_id" label={t("trainer")} options={[{ value: "", label: t("noTrainer") }, ...trainers]} />
            <TextInput name="date" type="date" label={t("date")} defaultValue={today} dir="ltr" required />
          </div>
          {chosen?.price ? (
            <p className="font-semibold text-brand">
              {t("fee")}: <bdi>{money(chosen.price)}</bdi>
              <span className="block text-sm font-normal text-muted">
                {chosen.firstPercent
                  ? t("mayPayTwice", { first: chosen.firstPercent, second: 100 - chosen.firstPercent })
                  : t("paidInFull")}
              </span>
            </p>
          ) : (
            <p className="text-sm text-danger">{t("noPrice")}</p>
          )}
          <p className="text-sm text-muted">{t("period")}</p>
          <div>
            <Button type="submit" disabled={!chosen?.price}>{t("addToCourse")}</Button>
          </div>
        </ActionForm>
      ) : null}
    </div>
  );
}
