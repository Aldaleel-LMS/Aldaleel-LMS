"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { AddSubscriber, MONTHS, type Choice, type CoursePrice, type OpenGroup } from "@/components/admin/add-subscriber";
import { ItemMenu, type MenuItem } from "@/components/admin/item-menu";
import { STATUS_STYLES } from "@/components/admin/status-styles";
import { ActionForm } from "@/components/ui/action-form";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { ExportButtons } from "@/components/ui/export-buttons";
import { SelectInput, TextInput } from "@/components/ui/form-fields";
import { cancelSubscription, deleteSubscription, editSubscription } from "@/lib/registration/actions";

export type Subscription = {
  id: string;
  code: string;
  name: string;
  courseId: string;
  course: string;
  trainerId: string;
  trainer: string;
  date: string;
  until: string;
  months: number | null;
  status: string;
  /** Nothing hangs on it: never active, nothing paid. */
  deletable: boolean;
};

const field = "min-h-11 rounded-lg border border-line bg-white px-3 font-normal";

export function SubscribersTable({
  rows,
  startUser,
  ...choices
}: {
  rows: Subscription[];
  /** Opens the adding form for this user. */
  startUser: string;
  trainees: Choice[];
  courses: Choice[];
  trainers: Choice[];
  prices: Record<string, CoursePrice>;
  groups: OpenGroup[];
}) {
  const t = useTranslations("Subscribers");
  const ts = useTranslations("Users.status");
  const te = useTranslations("Forms.errors");
  const locale = useLocale();
  const [adding, setAdding] = useState(startUser !== "");
  const [editing, setEditing] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [by, setBy] = useState<"" | "code" | "name" | "trainer">("");
  const [course, setCourse] = useState("");
  const [failed, setFailed] = useState("");
  const statusName = (s: string) => ts(s as "confirmed");
  const wanted = text.trim().toLowerCase();
  const shown = rows.filter(
    (r) => (!course || r.courseId === course) && (!wanted || (by ? r[by] : `${r.code} ${r.name} ${r.trainer}`).toLowerCase().includes(wanted)),
  );
  const head = [t("number"), t("trainee"), t("course"), t("trainer"), t("date"), t("until"), t("status")];

  async function run(action: typeof cancelSubscription, id: string, question: string) {
    if (!window.confirm(question)) return;
    const form = new FormData();
    form.set("enrollment_id", id);
    const result = await action({}, form);
    setFailed(result.error ?? "");
  }

  function menu(r: Subscription): MenuItem[] {
    const who = { name: r.name, course: r.course };
    const items: MenuItem[] = [];
    if (r.status !== "cancelled") {
      items.push(
        { label: t("edit"), onSelect: () => setEditing(r.id) },
        { label: t("cancel"), onSelect: () => void run(cancelSubscription, r.id, t("confirmCancel", who)), danger: true },
      );
    }
    items.push({
      label: t("delete"),
      disabled: !r.deletable,
      onSelect: () => void run(deleteSubscription, r.id, t("confirmDelete", who)),
      danger: true,
    });
    return items;
  }

  const edited = rows.find((r) => r.id === editing);
  return (
    <div className="flex flex-col gap-3">
      <div>
        <Button type="button" aria-expanded={adding} onClick={() => setAdding((v) => !v)}>
          {t("add")}
        </Button>
      </div>
      {adding ? <AddSubscriber trainee={startUser} {...choices} /> : null}
      {edited ? (
        <div className="rounded-xl border border-brand bg-white p-4">
          <h3 className="mb-3 font-bold text-brand">
            {t("edit")}: {edited.name} — {edited.course}
          </h3>
          <ActionForm key={edited.id} action={editSubscription}>
            <input type="hidden" name="enrollment_id" value={edited.id} />
            <div className="grid gap-4 md:grid-cols-3">
              <SelectInput
                name="trainer_id"
                label={t("trainer")}
                defaultValue={edited.trainerId}
                options={[{ value: "", label: t("chooseTrainer") }, ...choices.trainers]}
                required
              />
              <TextInput name="date" type="date" label={t("date")} defaultValue={edited.date} dir="ltr" required />
              <SelectInput
                name="months"
                label={t("duration")}
                defaultValue={edited.months ? String(edited.months) : ""}
                options={[
                  { value: "", label: t("unchanged") },
                  ...MONTHS.map((n) => ({ value: String(n), label: t("months", { count: n }) })),
                ]}
              />
            </div>
            <div className="flex gap-2">
              <Button type="submit">{t("save")}</Button>
              <Button type="button" variant="ghost" onClick={() => setEditing(null)}>
                {t("close")}
              </Button>
            </div>
          </ActionForm>
        </div>
      ) : null}
      <div role="search" className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1 text-sm font-medium">
          {t("searchBy")}
          <select value={by} onChange={(e) => setBy(e.target.value as typeof by)} className={field}>
            <option value="">{t("allFields")}</option>
            <option value="code">{t("number")}</option>
            <option value="name">{t("trainee")}</option>
            <option value="trainer">{t("trainer")}</option>
          </select>
        </label>
        <label className="flex min-w-64 flex-1 flex-col gap-1 text-sm font-medium">
          {t("search")}
          <input type="search" value={text} onChange={(e) => setText(e.target.value)} dir="auto" className={field} />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium">
          {t("course")}
          <select value={course} onChange={(e) => setCourse(e.target.value)} className={`${field} max-w-72`}>
            <option value="">{t("anyCourse")}</option>
            {choices.courses.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
        </label>
      </div>
      {failed ? <Alert tone="error">{te.has(failed) ? te(failed as "generic") : te("generic")}</Alert> : null}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted">{t("count", { count: shown.length })}</p>
        <ExportButtons
          name={t("title")}
          disabled={shown.length === 0}
          report={() => ({
            title: t("title"),
            head,
            rows: shown.map((r) => [r.code, r.name, r.course, r.trainer, r.date, r.until, statusName(r.status)]),
            widths: [20, 30, 40, 28, 16, 16, 16],
            rightToLeft: locale === "ar",
          })}
        />
      </div>
      {shown.length === 0 ? (
        <EmptyState>{t("none")}</EmptyState>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-line bg-white">
          <table className="w-full">
            <thead className="bg-brand-light text-brand">
              <tr>
                {head.map((h) => (
                  <th key={h} scope="col" className="whitespace-nowrap p-3 text-start font-semibold">
                    {h}
                  </th>
                ))}
                <th className="p-2">
                  <span className="sr-only">{t("edit")}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {shown.map((r) => (
                <tr key={r.id} className="border-t border-line align-top">
                  <td className="whitespace-nowrap p-3 font-semibold"><bdi dir="ltr">{r.code || "—"}</bdi></td>
                  <td className="p-3 font-semibold">{r.name}</td>
                  <td className="p-3">{r.course}</td>
                  <td className="p-3">{r.trainer}</td>
                  <td className="whitespace-nowrap p-3"><bdi dir="ltr">{r.date}</bdi></td>
                  <td className="whitespace-nowrap p-3">
                    {r.until ? <bdi dir="ltr">{r.until}</bdi> : r.months ? t("months", { count: r.months }) : "—"}
                  </td>
                  <td className="p-3">
                    <span className={`rounded-full px-2 py-0.5 font-medium ${STATUS_STYLES[r.status] ?? "bg-canvas"}`}>
                      {statusName(r.status)}
                    </span>
                  </td>
                  <td className="p-2">
                    <ItemMenu items={menu(r)} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
