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

export const MONTHS = [1, 3, 6, 9, 12];

/** One trainee from the users, with a course, a trainer, a length and a date. */
export function AddSubscriber({
  trainees,
  trainee = "",
  courses,
  trainers,
  prices,
  groups,
}: {
  trainees: Choice[];
  /** Already chosen when coming from the users list. */
  trainee?: string;
  courses: Choice[];
  trainers: Choice[];
  prices: Record<string, CoursePrice>;
  groups: OpenGroup[];
}) {
  const t = useTranslations("Registration");
  const ts = useTranslations("Subscribers");
  const format = useFormatter();
  const today = new Date().toISOString().slice(0, 10);
  const [user, setUser] = useState(trainee);
  const [course, setCourse] = useState(courses[0]?.value ?? "");
  const [trainer, setTrainer] = useState("");
  const [months, setMonths] = useState("6");
  const available = groups.filter(
    (g) => g.courseId === course && g.free >= 1 && (g.trainers.length === 0 || g.trainers.includes(trainer)),
  );
  const chosen = prices[course];
  const money = (n: number) => format.number(n, { style: "currency", currency: "LYD" });
  return (
    <div className="rounded-xl border border-line bg-white p-4">
      <h3 className="mb-3 font-bold text-brand">{ts("add")}</h3>
      <ActionForm action={addToCourse} successMessage={t("added")}>
        <div className="grid gap-4 md:grid-cols-2">
          <SelectInput
            name="users"
            label={ts("trainee")}
            value={user}
            onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setUser(e.target.value)}
            options={[{ value: "", label: ts("chooseTrainee") }, ...trainees]}
            required
          />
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
          <SelectInput
            name="months"
            label={ts("duration")}
            value={months}
            onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setMonths(e.target.value)}
            options={MONTHS.map((n) => ({ value: String(n), label: ts("months", { count: n }) }))}
          />
          <TextInput name="date" type="date" label={ts("date")} defaultValue={today} dir="ltr" required />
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
        <p className="text-sm text-muted">{ts("startsOnPayment")}</p>
        <div>
          <Button type="submit" disabled={!user || !chosen?.price || available.length === 0}>{ts("add")}</Button>
        </div>
      </ActionForm>
    </div>
  );
}
