"use client";

import { ItemMenu, type MenuItem } from "@/components/admin/item-menu";
import { useState, useRef } from "react";
import { useLocale, useTranslations } from "next-intl";
import { LocalizedField } from "@/components/ui/localized-field";
import { ActionForm } from "@/components/ui/action-form";
import { Checkbox, SelectInput, TextInput } from "@/components/ui/form-fields";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { COURSE_LOGO_BUCKET } from "@/lib/catalog/course-logos";
import { revalidatePath } from "@/lib/runtime/cache";
import { Alert } from "@/components/ui/alert";
import {
  saveModule,
  addPrice,
  deleteRow,
  deleteCourse,
  saveCourse,
  saveDeliveryModes,
  saveLesson,
  savePaymentSplit,
  setPricePublished,
} from "@/lib/admin/actions";
import { DELIVERY_MODES, LESSON_TYPES, LEVELS } from "@/lib/validation/catalog";
import type { Tables } from "@/lib/supabase/database.types";

type Option = { value: string; label: string };

function useStatusOptions(): Option[] {
  const t = useTranslations("Admin.status");
  return (["draft", "published", "archived"] as const).map((s) => ({ value: s, label: t(s) }));
}

function LocaleField() {
  return <input type="hidden" name="locale" value={useLocale()} />;
}

// ------------------------------------------------------------------ courses
export function CourseForm({ course, trainers }: { course?: Tables<"courses">; trainers: Option[] }) {
  const t = useTranslations("Admin.fields");
  const c = useTranslations("Catalog.levels");
  const f = useTranslations("Forms");
  const statuses = useStatusOptions();
  return (
    <ActionForm action={saveCourse}>
      <LocaleField />
      <input type="hidden" name="id" value={course?.id ?? ""} />
      <LocalizedField
        kind="input"
        name="title"
        label={t("title")}
        maxLength={200}
        values={{ ar: course?.title_ar, en: course?.title_en }}
      />
      <div className="grid gap-4 md:grid-cols-3">
        <TextInput
          name="code"
          label={t("courseCode")}
          dir="ltr"
          maxLength={6}
          defaultValue={course?.code ?? ""}
        />
        <SelectInput
          name="status"
          label={t("status")}
          defaultValue={course?.status ?? "draft"}
          options={statuses}
        />
        {trainers.length ? (
          <SelectInput
            name="trainer_id"
            label={t("trainer")}
            defaultValue={course?.trainer_id ?? ""}
            options={[{ value: "", label: t("none") }, ...trainers]}
          />
        ) : (
          // Without the list (a trainer cannot read accounts) the course keeps its trainer.
          <input type="hidden" name="trainer_id" value={course?.trainer_id ?? ""} />
        )}
        <TextInput
          name="access_days"
          type="number"
          min={1}
          max={3650}
          label={t("accessDays")}
          defaultValue={course?.access_days ?? ""}
        />
        <SelectInput
          name="level"
          label={t("level")}
          defaultValue={course?.level ?? ""}
          options={[{ value: "", label: t("none") }, ...LEVELS.map((l) => ({ value: l, label: c(l) }))]}
        />
        <TextInput
          name="duration_hours"
          type="number"
          step="0.5"
          min={0.5}
          label={t("durationHours")}
          defaultValue={course?.duration_hours ?? ""}
        />
      </div>
      <LocalizedField
        name="audience"
        label={t("audience")}
        values={{ ar: course?.audience_ar, en: course?.audience_en }}
        maxLength={2000}
      />
      <LocalizedField
        name="description"
        label={t("description")}
        values={{ ar: course?.description_ar, en: course?.description_en }}
        hint={t("bodyHint")}
        rows={5}
      />
      <LocalizedField
        name="objectives"
        label={t("objectives")}
        values={{ ar: course?.objectives_ar, en: course?.objectives_en }}
        hint={t("bodyHint")}
        rows={5}
        maxLength={8000}
      />
      <LocalizedField
        name="prerequisites"
        label={t("prerequisites")}
        values={{ ar: course?.prerequisites_ar, en: course?.prerequisites_en }}
        hint={t("bodyHint")}
        rows={5}
        maxLength={4000}
      />
      <Button type="submit" className="self-start">
        {f("save")}
      </Button>
    </ActionForm>
  );
}

export function DeliveryModesForm({ courseId, selected }: { courseId: string; selected: string[] }) {
  const t = useTranslations("Admin.course");
  const m = useTranslations("Catalog.modes");
  return (
    <ActionForm action={saveDeliveryModes}>
      <input type="hidden" name="course_id" value={courseId} />
      <div className="flex flex-wrap gap-x-6">
        {DELIVERY_MODES.map((mode) => (
          <Checkbox
            key={mode}
            name="modes"
            value={mode}
            label={m(mode)}
            defaultChecked={selected.includes(mode)}
          />
        ))}
      </div>
      <Button type="submit" variant="secondary" className="self-start">
        {t("saveModes")}
      </Button>
    </ActionForm>
  );
}

export function PriceForm({ courseId, modes }: { courseId: string; modes: { id: string; mode: string }[] }) {
  const t = useTranslations("Admin.fields");
  const c = useTranslations("Admin.course");
  const m = useTranslations("Catalog.modes");
  return (
    <ActionForm action={addPrice} resetOnSuccess>
      <input type="hidden" name="course_id" value={courseId} />
      <div className="grid gap-4 md:grid-cols-4">
        <TextInput
          name="amount_lyd"
          type="number"
          min={0}
          step="0.01"
          label={t("amount")}
          dir="ltr"
          required
        />
        <SelectInput
          name="delivery_option_id"
          label={t("deliveryOption")}
          defaultValue=""
          options={[
            { value: "", label: t("allModes") },
            ...modes.map((x) => ({ value: x.id, label: m(x.mode as "in_person") })),
          ]}
        />
        <TextInput name="valid_from" type="date" label={t("validFrom")} dir="ltr" />
        <TextInput name="valid_to" type="date" label={t("validTo")} dir="ltr" />
      </div>
      <Checkbox name="is_published" label={t("publishPrice")} />
      <Button type="submit" variant="secondary" className="self-start">
        {c("addPrice")}
      </Button>
    </ActionForm>
  );
}

/** Full payment only, or two payments with the first one's share. */
export function PaymentSplitForm({ courseId, percent }: { courseId: string; percent: number | null }) {
  const t = useTranslations("Admin.fields");
  const f = useTranslations("Forms");
  const [first, setFirst] = useState(percent === null ? "" : String(percent));
  const n = Number(first);
  return (
    <ActionForm action={savePaymentSplit}>
      <input type="hidden" name="course_id" value={courseId} />
      <div className="grid gap-4 md:grid-cols-4">
        <TextInput
          name="percent"
          type="number"
          min={1}
          max={99}
          step={1}
          label={t("firstPercent")}
          dir="ltr"
          value={first}
          onChange={(e: React.ChangeEvent<HTMLInputElement>) => setFirst(e.target.value)}
        />
      </div>
      <p className="text-sm text-muted">
        {n >= 1 && n <= 99 ? t("twoPayments", { first: n, second: 100 - n }) : t("fullPaymentOnly")}
      </p>
      <Button type="submit" variant="secondary" className="self-start">
        {f("save")}
      </Button>
    </ActionForm>
  );
}

/** A price row's options: publish or withdraw it, or delete it. */
export function PriceMenu({ id, published, redirectTo }: { id: string; published: boolean; redirectTo: string }) {
  const t = useTranslations("Admin.course");
  const submit = useRef<HTMLButtonElement>(null);
  return (
    <>
      <ActionForm action={setPricePublished}>
        <input type="hidden" name="id" value={id} />
        <input type="hidden" name="publish" value={published ? "0" : "1"} />
        <button ref={submit} type="submit" className="hidden" tabIndex={-1} aria-hidden />
      </ActionForm>
      <DeleteButton
        table="course_pricing"
        id={id}
        redirectTo={redirectTo}
        items={[{ label: published ? t("unpublish") : t("publish"), onSelect: () => submit.current?.click() }]}
      />
    </>
  );
}

export function ModuleForm({
  courseId,
  nextOrder,
  unit,
}: {
  courseId: string;
  nextOrder?: number;
  unit?: { id: string; title_ar: string; title_en: string; sort_order: number };
}) {
  const t = useTranslations("Admin.fields");
  const c = useTranslations("Admin.course");
  const f = useTranslations("Forms");
  return (
    <ActionForm action={saveModule} resetOnSuccess={!unit}>
      <input type="hidden" name="course_id" value={courseId} />
      {unit ? <input type="hidden" name="id" value={unit.id} /> : null}
      <div className="grid gap-4 md:grid-cols-[1fr_8rem]">
        <LocalizedField
          kind="input"
          name="title"
          id={`unit-title-${unit?.id ?? "new"}`}
          label={t("unitTitle")}
          maxLength={200}
          values={{ ar: unit?.title_ar, en: unit?.title_en }}
        />
        <TextInput name="sort_order" id={`unit-sort-${unit?.id ?? "new"}`} type="number" min={0} label={t("sortOrder")} defaultValue={unit?.sort_order ?? nextOrder} />
      </div>
      <Button type="submit" variant="secondary" className="self-start">
        {unit ? f("save") : c("addModule")}
      </Button>
    </ActionForm>
  );
}

export function LessonForm({
  moduleId,
  nextOrder,
  lesson,
}: {
  moduleId: string;
  nextOrder?: number;
  lesson?: Tables<"lessons">;
}) {
  const t = useTranslations("Admin.fields");
  const c = useTranslations("Admin.course");
  const f = useTranslations("Forms");
  const lt = useTranslations("Catalog.lessonTypes");
  const key = lesson?.id ?? moduleId;
  return (
    <ActionForm action={saveLesson} resetOnSuccess={!lesson}>
      <input type="hidden" name="module_id" value={moduleId} />
      {lesson ? <input type="hidden" name="id" value={lesson.id} /> : null}
      <TextInput
        name="title_ar"
        id={`lesson-title-${key}`}
        label={t("lessonTitle")}
        dir="auto"
        required
        maxLength={200}
        defaultValue={lesson?.title_ar}
      />
      <div className="grid gap-4 md:grid-cols-4">
        <SelectInput
          name="type"
          id={`lesson-type-${key}`}
          label={t("lessonType")}
          defaultValue={lesson?.type ?? "video"}
          options={LESSON_TYPES.map((x) => ({ value: x, label: lt(x) }))}
        />
        <TextInput
          name="video_ref"
          id={`lesson-video_ref-${key}`}
          label={t("videoRef")}
          hint={t("videoHint")}
          dir="ltr"
          maxLength={500}
          defaultValue={lesson?.video_ref ?? ""}
        />
        <TextInput
          name="duration_min"
          id={`lesson-duration-${key}`}
          type="number"
          min={1}
          label={t("durationMin")}
          defaultValue={lesson?.duration_min ?? ""}
        />
        <TextInput
          name="sort_order"
          id={`lesson-sort-${key}`}
          type="number"
          min={0}
          label={t("sortOrder")}
          defaultValue={lesson?.sort_order ?? nextOrder}
        />
      </div>
      <LocalizedField
        kind="rich"
        name="body"
        id={`lesson-body-${key}`}
        label={t("body")}
        hint={t("richHint")}
        rows={lesson ? 14 : 5}
        values={{ ar: lesson?.body_ar, en: lesson?.body_en }}
      />
      <Checkbox name="is_free_preview" label={t("freePreview")} defaultChecked={lesson?.is_free_preview} />
      <Button type="submit" variant={lesson ? "primary" : "secondary"} className="self-start">
        {lesson ? f("save") : c("addLesson")}
      </Button>
    </ActionForm>
  );
}

// ------------------------------------------------------------------ shared
/** An item's three-dots menu: its options, then delete (asked before it happens). */
export function DeleteButton({
  table,
  id,
  redirectTo,
  items = [],
  noDelete = false,
}: {
  table: string;
  id: string;
  redirectTo?: string;
  items?: MenuItem[];
  noDelete?: boolean;
}) {
  const f = useTranslations("Forms");
  const submit = useRef<HTMLButtonElement>(null);
  const remove: MenuItem = {
    label: f("delete"),
    danger: true,
    onSelect: () => {
      if (window.confirm(f("confirmDelete"))) submit.current?.click();
    },
  };
  return (
    <div className="flex flex-col items-end gap-1">
      <ItemMenu items={noDelete ? items : [...items, remove]} />
      {noDelete ? null : (
        <ActionForm action={deleteRow}>
          <input type="hidden" name="table" value={table} />
          <input type="hidden" name="id" value={id} />
          {redirectTo ? <input type="hidden" name="redirect" value={redirectTo} /> : null}
          <button ref={submit} type="submit" className="hidden" tabIndex={-1} aria-hidden />
        </ActionForm>
      )}
    </div>
  );
}

export function DeleteCourseForm({ id }: { id: string }) {
  const t = useTranslations("Admin.course");
  return (
    <ActionForm action={deleteCourse}>
      <LocaleField />
      <input type="hidden" name="id" value={id} />
      <p className="text-sm text-muted">{t("deleteHint")}</p>
      <Checkbox name="confirm" label={t("confirmDelete")} />
      <Button type="submit" variant="secondary" className="self-start text-danger">
        {t("delete")}
      </Button>
    </ActionForm>
  );
}

/** The course's picture: uploaded to the public course-logos bucket, its path kept on the course. */
export function CourseImageForm({ courseId, path }: { courseId: string; path: string | null }) {
  const t = useTranslations("Admin.course");
  const [state, setState] = useState<"saved" | "type" | "failed" | null>(null);
  const [busy, setBusy] = useState(false);

  async function upload(file: File) {
    const ext = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" }[file.type];
    if (!ext || file.size > 2 * 1024 * 1024) return setState("type");
    setBusy(true);
    const supabase = createClient();
    const next = `${courseId}/logo-${Date.now()}.${ext}`;
    const bucket = supabase.storage.from(COURSE_LOGO_BUCKET);
    let failed = Boolean((await bucket.upload(next, file)).error);
    if (!failed)
      failed = Boolean((await supabase.from("courses").update({ logo_path: next }).eq("id", courseId)).error);
    if (!failed && path) await bucket.remove([path]);
    setBusy(false);
    setState(failed ? "failed" : "saved");
    if (!failed) revalidatePath("/", "layout");
  }

  return (
    <div className="flex flex-col gap-2">
      <label className="flex flex-col gap-1 text-sm font-medium">
        {t("image")}
        <input
          type="file"
          accept="image/png,image/jpeg,image/webp"
          disabled={busy}
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void upload(file);
          }}
        />
      </label>
      {state ? (
        <Alert tone={state === "saved" ? "success" : "error"}>{t(`imageState.${state}`)}</Alert>
      ) : null}
    </div>
  );
}
