"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ActionForm } from "@/components/ui/action-form";
import { Checkbox, SelectInput, TextArea, TextInput } from "@/components/ui/form-fields";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { COURSE_LOGO_BUCKET } from "@/lib/catalog/course-logos";
import { revalidatePath } from "@/lib/runtime/cache";
import { Alert } from "@/components/ui/alert";
import {
  addModule,
  addResource,
  addPrice,
  deleteRow,
  deleteCourse,
  saveCourse,
  saveDeliveryModes,
  saveLesson,
  setPricePublished,
} from "@/lib/admin/actions";
import { DELIVERY_MODES, LESSON_TYPES, LEVELS } from "@/lib/validation/catalog";
import type { Tables } from "@/lib/supabase/database.types";
import { RichTextArea } from "@/components/admin/rich-text-editor";

type Option = { value: string; label: string };

function useStatusOptions(): Option[] {
  const t = useTranslations("Admin.status");
  return (["draft", "published", "archived"] as const).map((s) => ({ value: s, label: t(s) }));
}

function Pair({ children }: { children: React.ReactNode }) {
  return <div className="grid gap-4 md:grid-cols-2">{children}</div>;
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
      <Pair>
        <TextInput name="title_ar" label={t("titleAr")} dir="rtl" required defaultValue={course?.title_ar ?? ""} />
        <TextInput name="title_en" label={t("titleEn")} dir="ltr" required defaultValue={course?.title_en ?? ""} />
      </Pair>
      <div className="grid gap-4 md:grid-cols-3">
        <SelectInput name="status" label={t("status")} defaultValue={course?.status ?? "draft"} options={statuses} />
        <SelectInput
          name="trainer_id"
          label={t("trainer")}
          defaultValue={course?.trainer_id ?? ""}
          options={[{ value: "", label: t("none") }, ...trainers]}
        />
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
      <Pair>
        <TextArea
          name="audience_ar"
          label={t("audienceAr")}
          dir="rtl"
          defaultValue={course?.audience_ar ?? ""}
          maxLength={2000}
        />
        <TextArea
          name="audience_en"
          label={t("audienceEn")}
          dir="ltr"
          defaultValue={course?.audience_en ?? ""}
          maxLength={2000}
        />
      </Pair>
      <Pair>
        <TextArea
          name="description_ar"
          label={t("descriptionAr")}
          hint={t("bodyHint")}
          dir="rtl"
          rows={5}
          defaultValue={course?.description_ar ?? ""}
        />
        <TextArea
          name="description_en"
          label={t("descriptionEn")}
          hint={t("bodyHint")}
          dir="ltr"
          rows={5}
          defaultValue={course?.description_en ?? ""}
        />
      </Pair>
      <Pair>
        <TextArea
          name="objectives_ar"
          label={t("objectivesAr")}
          hint={t("bodyHint")}
          dir="rtl"
          rows={5}
          defaultValue={course?.objectives_ar ?? ""}
          maxLength={8000}
        />
        <TextArea
          name="objectives_en"
          label={t("objectivesEn")}
          hint={t("bodyHint")}
          dir="ltr"
          rows={5}
          defaultValue={course?.objectives_en ?? ""}
          maxLength={8000}
        />
      </Pair>
      <Pair>
        <TextArea
          name="prerequisites_ar"
          label={t("prerequisitesAr")}
          hint={t("bodyHint")}
          dir="rtl"
          rows={5}
          defaultValue={course?.prerequisites_ar ?? ""}
          maxLength={4000}
        />
        <TextArea
          name="prerequisites_en"
          label={t("prerequisitesEn")}
          hint={t("bodyHint")}
          dir="ltr"
          rows={5}
          defaultValue={course?.prerequisites_en ?? ""}
          maxLength={4000}
        />
      </Pair>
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

export function PricePublishToggle({ id, published }: { id: string; published: boolean }) {
  const t = useTranslations("Admin.course");
  return (
    <ActionForm action={setPricePublished}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="publish" value={published ? "0" : "1"} />
      <Button type="submit" variant="ghost" className="min-h-9 px-3 text-sm">
        {published ? t("unpublish") : t("publish")}
      </Button>
    </ActionForm>
  );
}

export function ModuleForm({ courseId, nextOrder }: { courseId: string; nextOrder: number }) {
  const t = useTranslations("Admin.fields");
  const c = useTranslations("Admin.course");
  return (
    <ActionForm action={addModule} resetOnSuccess>
      <input type="hidden" name="course_id" value={courseId} />
      <div className="grid gap-4 md:grid-cols-[1fr_1fr_8rem]">
        <TextInput name="title_ar" label={t("titleAr")} dir="rtl" maxLength={200} />
        <TextInput name="title_en" label={t("titleEn")} dir="ltr" maxLength={200} />
        <TextInput name="sort_order" type="number" min={0} label={t("sortOrder")} defaultValue={nextOrder} />
      </div>
      <p className="text-sm text-muted">{c("moduleTitleHint")}</p>
      <Button type="submit" variant="secondary" className="self-start">
        {c("addModule")}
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
      <Pair>
        <TextInput
          name="title_ar"
          id={`lesson-title_ar-${key}`}
          label={t("titleAr")}
          dir="rtl"
          required
          maxLength={200}
          defaultValue={lesson?.title_ar}
        />
        <TextInput
          name="title_en"
          id={`lesson-title_en-${key}`}
          label={t("titleEn")}
          dir="ltr"
          required
          maxLength={200}
          defaultValue={lesson?.title_en}
        />
      </Pair>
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
      <Pair>
        <RichTextArea
          name="body_ar"
          id={`lesson-body_ar-${key}`}
          label={t("bodyAr")}
          hint={t("richHint")}
          dir="rtl"
          rows={lesson ? 14 : 5}
          defaultValue={lesson?.body_ar ?? ""}
        />
        <RichTextArea
          name="body_en"
          id={`lesson-body_en-${key}`}
          label={t("bodyEn")}
          hint={t("richHint")}
          dir="ltr"
          rows={lesson ? 14 : 5}
          defaultValue={lesson?.body_en ?? ""}
        />
      </Pair>
      <Checkbox name="is_free_preview" label={t("freePreview")} defaultChecked={lesson?.is_free_preview} />
      <Button type="submit" variant={lesson ? "primary" : "secondary"} className="self-start">
        {lesson ? f("save") : c("addLesson")}
      </Button>
    </ActionForm>
  );
}

export function ResourceForm({ lessonId, nextOrder }: { lessonId: string; nextOrder: number }) {
  const t = useTranslations("Admin.fields");
  const c = useTranslations("Admin.course");
  return (
    <ActionForm action={addResource} resetOnSuccess>
      <input type="hidden" name="lesson_id" value={lessonId} />
      <Pair>
        <TextInput
          name="title_ar"
          id="res-title_ar"
          label={t("titleAr")}
          dir="rtl"
          required
          maxLength={200}
        />
        <TextInput
          name="title_en"
          id="res-title_en"
          label={t("titleEn")}
          dir="ltr"
          required
          maxLength={200}
        />
      </Pair>
      <div className="grid gap-4 md:grid-cols-[1fr_8rem]">
        <TextInput
          name="url"
          id="res-url"
          type="url"
          label={t("resourceUrl")}
          dir="ltr"
          required
          maxLength={1000}
        />
        <TextInput
          name="sort_order"
          id="res-sort"
          type="number"
          min={0}
          label={t("sortOrder")}
          defaultValue={nextOrder}
        />
      </div>
      <Button type="submit" variant="secondary" className="self-start">
        {c("addResource")}
      </Button>
    </ActionForm>
  );
}

// ------------------------------------------------------------------ shared
export function DeleteButton({
  table,
  id,
  redirectTo,
  label,
}: {
  table: string;
  id: string;
  redirectTo?: string;
  label?: string;
}) {
  const f = useTranslations("Forms");
  return (
    <ActionForm action={deleteRow}>
      <input type="hidden" name="table" value={table} />
      <input type="hidden" name="id" value={id} />
      {redirectTo ? <input type="hidden" name="redirect" value={redirectTo} /> : null}
      <Button
        type="submit"
        variant="ghost"
        className="min-h-9 px-3 text-sm text-danger hover:bg-danger-light"
      >
        {label ?? f("delete")}
      </Button>
    </ActionForm>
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
    if (!failed) failed = Boolean((await supabase.from("courses").update({ logo_path: next }).eq("id", courseId)).error);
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
      {state ? <Alert tone={state === "saved" ? "success" : "error"}>{t(`imageState.${state}`)}</Alert> : null}
    </div>
  );
}
