"use client";

import { useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { ActionForm } from "@/components/ui/action-form";
import { Button } from "@/components/ui/button";
import { SelectInput, TextInput } from "@/components/ui/form-fields";
import { addToCourse } from "@/lib/registration/actions";

export type Choice = { value: string; label: string };
export type OpenGroup = { id: string; code: string; courseId: string; trainers: string[]; free: number };
/** What the system manager set for a course. */
export type CoursePrice = { price: number | null; firstPercent: number | null };

/** Course, trainer and date for the users ticked in the table; the fee is the course's price. */
export function AddToCourse({
  users,
  courses,
  trainers,
  prices,
  groups,
  wanted,
}: {
  users: string[];
  courses: Choice[];
  trainers: Choice[];
  prices: Record<string, CoursePrice>;
  groups: OpenGroup[];
  /** What the one ticked trainee asked for at sign-up. */
  wanted?: { course: string; trainer: string };
}) {
  const t = useTranslations("Registration");
  const format = useFormatter();
  const today = new Date().toISOString().slice(0, 10);
  const [course, setCourse] = useState(wanted?.course || (courses[0]?.value ?? ""));
  const [trainer, setTrainer] = useState(wanted?.trainer ?? "");
  const available = groups.filter(
    (g) => g.courseId === course && g.free >= users.length && (g.trainers.length === 0 || g.trainers.includes(trainer)),
  );
  const chosen = prices[course];
  const money = (n: number) => format.number(n, { style: "currency", currency: "LYD" });
  return (
    <div className="rounded-xl border border-line bg-white p-4">
      <h3 className="mb-2 font-bold text-brand">{t("addToCourse")}</h3>
      <p className="mb-3 text-sm text-muted">{t("chosen", { count: users.length })}</p>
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
          <SelectInput
            name="trainer_id"
            label={t("trainer")}
            value={trainer}
            onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setTrainer(e.target.value)}
            options={[{ value: "", label: t("chooseTrainer") }, ...trainers]}
            required
          />
          <SelectInput
            name="group_id"
            label={t("group")}
            options={[
              { value: "", label: t("chooseGroup") },
              ...available.map((g) => ({ value: g.id, label: `${g.code} (${t("free", { count: g.free })})` })),
            ]}
            required
          />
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
        {trainer && available.length === 0 ? <p className="text-sm text-danger">{t("noGroup")}</p> : null}
        <p className="text-sm text-muted">{t("period")}</p>
        <div>
          <Button type="submit" disabled={!chosen?.price || available.length === 0}>{t("addToCourse")}</Button>
        </div>
      </ActionForm>
    </div>
  );
}
