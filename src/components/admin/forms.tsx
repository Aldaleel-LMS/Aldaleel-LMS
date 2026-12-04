"use client";

import { useLocale, useTranslations } from "next-intl";
import { ActionForm } from "@/components/ui/action-form";
import { Checkbox, SelectInput, TextArea, TextInput } from "@/components/ui/form-fields";
import { Button } from "@/components/ui/button";
import {
  addModule,
  addResource,
  addPrice,
  deleteRow,
  handleRequest,
  saveArticle,
  saveCategory,
  saveCertification,
  saveCourse,
  saveDeliveryModes,
  saveLesson,
  saveProgram,
  saveSettings,
  setPricePublished,
} from "@/lib/admin/actions";
import { ARTICLE_TYPES, DELIVERY_MODES, LESSON_TYPES, LEVELS } from "@/lib/validation/catalog";
import { REQUEST_STATUSES } from "@/lib/validation/requests";
import { LONG_SETTING_KEYS, SETTING_KEYS } from "@/lib/admin/setting-keys";
import type { Tables } from "@/lib/supabase/database.types";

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

// ------------------------------------------------------------------ programs
export function ProgramForm({
  program,
  categories,
  tracks,
}: {
  program?: Tables<"programs">;
  categories: Option[];
  tracks: Option[];
}) {
  const t = useTranslations("Admin.fields");
  const c = useTranslations("Catalog.levels");
  const f = useTranslations("Forms");
  const statuses = useStatusOptions();
  return (
    <ActionForm action={saveProgram}>
      <LocaleField />
      {program ? <input type="hidden" name="id" value={program.id} /> : null}
      <Pair>
        <TextInput
          name="title_ar"
          label={t("titleAr")}
          dir="rtl"
          required
          defaultValue={program?.title_ar}
          maxLength={200}
        />
        <TextInput
          name="title_en"
          label={t("titleEn")}
          dir="ltr"
          required
          defaultValue={program?.title_en}
          maxLength={200}
        />
      </Pair>
      <Pair>
        <TextInput
          name="slug"
          label={t("slug")}
          hint={t("slugHint")}
          dir="ltr"
          required
          defaultValue={program?.slug}
          maxLength={80}
        />
        <SelectInput
          name="status"
          label={t("status")}
          defaultValue={program?.status ?? "draft"}
          options={statuses}
        />
      </Pair>
      <div className="grid gap-4 md:grid-cols-4">
        <SelectInput
          name="certification_code"
          label={t("track")}
          defaultValue={program?.certification_code ?? ""}
          options={[{ value: "", label: t("none") }, ...tracks]}
        />
        <SelectInput
          name="category_id"
          label={t("category")}
          defaultValue={program?.category_id ?? ""}
          options={[{ value: "", label: t("none") }, ...categories]}
        />
        <SelectInput
          name="level"
          label={t("level")}
          defaultValue={program?.level ?? ""}
          options={[{ value: "", label: t("none") }, ...LEVELS.map((l) => ({ value: l, label: c(l) }))]}
        />
        <TextInput
          name="sort_order"
          type="number"
          label={t("sortOrder")}
          defaultValue={program?.sort_order ?? 0}
        />
      </div>
      <Pair>
        <TextArea
          name="summary_ar"
          label={t("summaryAr")}
          dir="rtl"
          defaultValue={program?.summary_ar ?? ""}
          maxLength={2000}
        />
        <TextArea
          name="summary_en"
          label={t("summaryEn")}
          dir="ltr"
          defaultValue={program?.summary_en ?? ""}
          maxLength={2000}
        />
      </Pair>
      <Pair>
        <TextArea
          name="audience_ar"
          label={t("audienceAr")}
          dir="rtl"
          defaultValue={program?.audience_ar ?? ""}
          maxLength={2000}
        />
        <TextArea
          name="audience_en"
          label={t("audienceEn")}
          dir="ltr"
          defaultValue={program?.audience_en ?? ""}
          maxLength={2000}
        />
      </Pair>
      <Button type="submit" className="self-start">
        {f("save")}
      </Button>
    </ActionForm>
  );
}

// ------------------------------------------------------------------ courses
export function CourseForm({
  course,
  programs,
  defaultProgram,
}: {
  course?: Tables<"courses">;
  programs: Option[];
  defaultProgram?: string;
}) {
  const t = useTranslations("Admin.fields");
  const f = useTranslations("Forms");
  const statuses = useStatusOptions();
  return (
    <ActionForm action={saveCourse}>
      <LocaleField />
      {course ? <input type="hidden" name="id" value={course.id} /> : null}
      <Pair>
        <TextInput
          name="title_ar"
          label={t("titleAr")}
          dir="rtl"
          required
          defaultValue={course?.title_ar}
          maxLength={200}
        />
        <TextInput
          name="title_en"
          label={t("titleEn")}
          dir="ltr"
          required
          defaultValue={course?.title_en}
          maxLength={200}
        />
      </Pair>
      <div className="grid gap-4 md:grid-cols-3">
        <SelectInput
          name="program_id"
          label={t("program")}
          defaultValue={course?.program_id ?? defaultProgram ?? programs[0]?.value}
          options={programs}
        />
        <TextInput
          name="slug"
          label={t("slug")}
          hint={t("slugHint")}
          dir="ltr"
          required
          defaultValue={course?.slug}
          maxLength={80}
        />
        <SelectInput
          name="status"
          label={t("status")}
          defaultValue={course?.status ?? "draft"}
          options={statuses}
        />
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        <TextInput
          name="duration_hours"
          type="number"
          step="0.5"
          min={0.5}
          label={t("durationHours")}
          defaultValue={course?.duration_hours ?? ""}
        />
        <TextInput
          name="sort_order"
          type="number"
          label={t("sortOrder")}
          defaultValue={course?.sort_order ?? 0}
        />
      </div>
      {(["description", "objectives", "prerequisites"] as const).map((k) => (
        <Pair key={k}>
          <TextArea
            name={`${k}_ar`}
            label={t(`${k}Ar`)}
            hint={t("bodyHint")}
            dir="rtl"
            rows={5}
            defaultValue={course?.[`${k}_ar`] ?? ""}
          />
          <TextArea
            name={`${k}_en`}
            label={t(`${k}En`)}
            hint={t("bodyHint")}
            dir="ltr"
            rows={5}
            defaultValue={course?.[`${k}_en`] ?? ""}
          />
        </Pair>
      ))}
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
        <TextInput name="title_ar" label={t("titleAr")} dir="rtl" required maxLength={200} />
        <TextInput name="title_en" label={t("titleEn")} dir="ltr" required maxLength={200} />
        <TextInput name="sort_order" type="number" min={0} label={t("sortOrder")} defaultValue={nextOrder} />
      </div>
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
        <TextArea
          name="body_ar"
          id={`lesson-body_ar-${key}`}
          label={t("bodyAr")}
          hint={t("bodyHint")}
          dir="rtl"
          rows={lesson ? 10 : 3}
          defaultValue={lesson?.body_ar ?? ""}
        />
        <TextArea
          name="body_en"
          id={`lesson-body_en-${key}`}
          label={t("bodyEn")}
          hint={t("bodyHint")}
          dir="ltr"
          rows={lesson ? 10 : 3}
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

// ------------------------------------------------------------------ categories / certifications
export function CategoryForm({ category }: { category?: Tables<"program_categories"> }) {
  const t = useTranslations("Admin.fields");
  const f = useTranslations("Forms");
  return (
    <ActionForm action={saveCategory} resetOnSuccess={!category}>
      {category ? <input type="hidden" name="id" value={category.id} /> : null}
      <div className="grid gap-4 md:grid-cols-[1fr_1fr_1fr_6rem]">
        <TextInput
          name="name_ar"
          id={`name_ar-${category?.id ?? "new"}`}
          label={t("nameAr")}
          dir="rtl"
          required
          defaultValue={category?.name_ar}
        />
        <TextInput
          name="name_en"
          id={`name_en-${category?.id ?? "new"}`}
          label={t("nameEn")}
          dir="ltr"
          required
          defaultValue={category?.name_en}
        />
        <TextInput
          name="slug"
          id={`slug-${category?.id ?? "new"}`}
          label={t("slug")}
          dir="ltr"
          required
          defaultValue={category?.slug}
        />
        <TextInput
          name="sort_order"
          id={`sort-${category?.id ?? "new"}`}
          type="number"
          label={t("sortOrder")}
          defaultValue={category?.sort_order ?? 0}
        />
      </div>
      <Button type="submit" variant={category ? "secondary" : "primary"} className="self-start">
        {category ? f("save") : f("add")}
      </Button>
    </ActionForm>
  );
}

export function CertificationForm({ cert }: { cert: Tables<"professional_certifications"> }) {
  const t = useTranslations("Admin.fields");
  const f = useTranslations("Forms");
  const id = (n: string) => `${n}-${cert.code}`;
  return (
    <ActionForm action={saveCertification}>
      <input type="hidden" name="code" value={cert.code} />
      <Pair>
        <TextInput
          name="name_ar"
          id={id("name_ar")}
          label={t("nameAr")}
          dir="rtl"
          required
          defaultValue={cert.name_ar}
        />
        <TextInput
          name="name_en"
          id={id("name_en")}
          label={t("nameEn")}
          dir="ltr"
          required
          defaultValue={cert.name_en}
        />
      </Pair>
      <Pair>
        <TextArea
          name="description_ar"
          id={id("description_ar")}
          label={t("descriptionAr")}
          hint={t("bodyHint")}
          dir="rtl"
          defaultValue={cert.description_ar ?? ""}
        />
        <TextArea
          name="description_en"
          id={id("description_en")}
          label={t("descriptionEn")}
          hint={t("bodyHint")}
          dir="ltr"
          defaultValue={cert.description_en ?? ""}
        />
      </Pair>
      <Checkbox name="is_active" label={t("active")} defaultChecked={cert.is_active} />
      <Button type="submit" variant="secondary" className="self-start">
        {f("save")}
      </Button>
    </ActionForm>
  );
}

// ------------------------------------------------------------------ articles
export function ArticleForm({ article }: { article?: Tables<"articles"> }) {
  const t = useTranslations("Admin.fields");
  const at = useTranslations("Admin.articleTypes");
  const f = useTranslations("Forms");
  const statuses = useStatusOptions();
  return (
    <ActionForm action={saveArticle}>
      <LocaleField />
      {article ? <input type="hidden" name="id" value={article.id} /> : null}
      <Pair>
        <TextInput
          name="title_ar"
          label={t("titleAr")}
          dir="rtl"
          required
          defaultValue={article?.title_ar}
          maxLength={200}
        />
        <TextInput
          name="title_en"
          label={t("titleEn")}
          dir="ltr"
          required
          defaultValue={article?.title_en}
          maxLength={200}
        />
      </Pair>
      <div className="grid gap-4 md:grid-cols-3">
        <TextInput
          name="slug"
          label={t("slug")}
          hint={t("slugHint")}
          dir="ltr"
          required
          defaultValue={article?.slug}
          maxLength={120}
        />
        <SelectInput
          name="type"
          label={t("type")}
          defaultValue={article?.type ?? "knowledge"}
          options={ARTICLE_TYPES.map((x) => ({ value: x, label: at(x) }))}
        />
        <SelectInput
          name="status"
          label={t("status")}
          defaultValue={article?.status ?? "draft"}
          options={statuses}
        />
      </div>
      <Pair>
        <TextArea
          name="excerpt_ar"
          label={t("excerptAr")}
          dir="rtl"
          rows={2}
          defaultValue={article?.excerpt_ar ?? ""}
          maxLength={1000}
        />
        <TextArea
          name="excerpt_en"
          label={t("excerptEn")}
          dir="ltr"
          rows={2}
          defaultValue={article?.excerpt_en ?? ""}
          maxLength={1000}
        />
      </Pair>
      <Pair>
        <TextArea
          name="body_ar"
          label={t("bodyAr")}
          hint={t("bodyHint")}
          dir="rtl"
          rows={14}
          defaultValue={article?.body_ar ?? ""}
        />
        <TextArea
          name="body_en"
          label={t("bodyEn")}
          hint={t("bodyHint")}
          dir="ltr"
          rows={14}
          defaultValue={article?.body_en ?? ""}
        />
      </Pair>
      <Button type="submit" className="self-start">
        {f("save")}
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

export function RequestForm({
  kind,
  id,
  status,
  note,
  quotedAmount,
}: {
  kind: keyof typeof REQUEST_STATUSES;
  id: string;
  status: string;
  note: string | null;
  quotedAmount?: number | null;
}) {
  const t = useTranslations("Admin");
  return (
    <ActionForm action={handleRequest}>
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="id" value={id} />
      <div className="grid gap-3 md:grid-cols-[12rem_1fr_auto] md:items-end">
        <SelectInput
          name="status"
          id={`status-${id}`}
          label={t("list.status")}
          defaultValue={status}
          options={REQUEST_STATUSES[kind].map((s) => ({ value: s, label: t(`requestStatus.${s}`) }))}
        />
        <TextInput
          name="staff_note"
          id={`note-${id}`}
          label={t("requestFields.note")}
          defaultValue={note ?? ""}
          maxLength={2000}
        />
        {kind === "quotation" ? (
          <TextInput
            name="quoted_amount_lyd"
            id={`amount-${id}`}
            type="number"
            min={0}
            step="0.01"
            dir="ltr"
            label={t("requestFields.quotedAmount")}
            defaultValue={quotedAmount ?? ""}
          />
        ) : null}
      </div>
      <Button type="submit" variant="secondary" className="self-start">
        {t("requestFields.update")}
      </Button>
    </ActionForm>
  );
}

export function SettingsForm({
  values,
}: {
  values: Record<string, { value_ar: string | null; value_en: string | null }>;
}) {
  const t = useTranslations("Admin.settingKeys");
  const f = useTranslations("Forms");
  return (
    <ActionForm action={saveSettings}>
      {SETTING_KEYS.map((key) => {
        const Long = LONG_SETTING_KEYS.has(key);
        const label = t(key.replace(/\./g, "_") as "page_about");
        const v = values[key];
        return (
          <fieldset key={key} className="flex flex-col gap-2 rounded-lg border border-line p-4">
            <legend className="px-1 font-semibold text-brand">{label}</legend>
            <Pair>
              {Long ? (
                <>
                  <TextArea
                    name={`${key}:ar`}
                    label="العربية"
                    dir="rtl"
                    rows={6}
                    defaultValue={v?.value_ar ?? ""}
                  />
                  <TextArea
                    name={`${key}:en`}
                    label="English"
                    dir="ltr"
                    rows={6}
                    defaultValue={v?.value_en ?? ""}
                  />
                </>
              ) : (
                <>
                  <TextInput name={`${key}:ar`} label="العربية" dir="auto" defaultValue={v?.value_ar ?? ""} />
                  <TextInput name={`${key}:en`} label="English" dir="ltr" defaultValue={v?.value_en ?? ""} />
                </>
              )}
            </Pair>
          </fieldset>
        );
      })}
      <Button type="submit" className="self-start">
        {f("save")}
      </Button>
    </ActionForm>
  );
}
