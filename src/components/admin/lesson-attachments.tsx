"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { BilingualField, BilingualScope } from "@/components/ui/bilingual-field";
import { createClient } from "@/lib/supabase/client";
import { revalidatePath } from "@/lib/runtime/cache";
import { COURSE_FILE_ACCEPT, COURSE_FILE_BUCKET, courseFilePath, courseFileProblem } from "@/lib/training-files/course-files";

type Attachment = {
  id: string;
  title_ar: string;
  title_en: string;
  kind: string;
  url: string | null;
  storage_path: string | null;
  sort_order: number;
};

/** A lesson's files and videos: each one uploaded from the device or given as a link. */
export function LessonAttachments({
  courseId,
  lessonId,
  resources,
}: {
  courseId: string;
  lessonId: string;
  resources: Attachment[];
}) {
  const t = useTranslations("LessonAttachments");
  const locale = useLocale();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [formKey, setFormKey] = useState(0);

  async function open(r: Attachment) {
    // Opened before the request, so the browser does not block it as a pop-up.
    const tab = window.open("", "_blank");
    const url = r.url ?? (await createClient().storage.from(COURSE_FILE_BUCKET).createSignedUrl(r.storage_path!, 3600)).data?.signedUrl;
    if (!tab) return;
    if (!url) {
      tab.close();
      return setError(t("failed"));
    }
    tab.opener = null;
    tab.location.href = url;
  }

  async function remove(r: Attachment) {
    if (!window.confirm(t("confirmDelete"))) return;
    const supabase = createClient();
    const { error: dbError } = await supabase.from("lesson_resources").delete().eq("id", r.id);
    if (dbError) return setError(t("failed"));
    if (r.storage_path) await supabase.storage.from(COURSE_FILE_BUCKET).remove([r.storage_path]);
    revalidatePath("/", "layout");
  }

  async function add(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const form = new FormData(e.currentTarget);
    const file = form.get("file") as File | null;
    const chosen = file && file.name ? file : null;
    const url = String(form.get("url") ?? "").trim();
    if (!chosen && !url) return setError(t("nothing"));
    if (chosen && url) return setError(t("oneOnly"));
    if (url && !/^https:\/\/\S+$/.test(url)) return setError(t("https"));
    let path: string | null = null;
    if (chosen) {
      const kind = chosen.type.startsWith("video/") ? "video" : "document";
      const problem = courseFileProblem(kind, chosen);
      if (problem) return setError(t(problem));
      path = courseFilePath(courseId, crypto.randomUUID(), chosen.type);
      if (!path) return setError(t("type"));
    }
    const ar = String(form.get("title_ar") ?? "").trim();
    const en = String(form.get("title_en") ?? "").trim();
    const fallback = (chosen ? chosen.name.replace(/\.[^.]+$/, "") : url).slice(0, 200);

    setBusy(true);
    const supabase = createClient();
    if (chosen && path) {
      const { error: uploadError } = await supabase.storage
        .from(COURSE_FILE_BUCKET)
        .upload(path, chosen, { contentType: chosen.type, upsert: false });
      if (uploadError) {
        setBusy(false);
        return setError(t("failed"));
      }
    }
    const { error: dbError } = await supabase.from("lesson_resources").insert({
      lesson_id: lessonId,
      title_ar: (ar || en || fallback).slice(0, 200),
      title_en: (en || ar || fallback).slice(0, 200),
      kind: path ? "file" : "link",
      storage_path: path,
      url: path ? null : url,
      sort_order: (resources.at(-1)?.sort_order ?? 0) + 1,
    });
    if (dbError) {
      // Do not leave an uploaded file nobody lists.
      if (path) await supabase.storage.from(COURSE_FILE_BUCKET).remove([path]);
      setBusy(false);
      return setError(t("failed"));
    }
    setBusy(false);
    setFormKey((k) => k + 1);
    revalidatePath("/", "layout");
  }

  return (
    <div className="flex flex-col gap-4">
      {resources.length === 0 ? (
        <p className="text-sm text-muted">{t("none")}</p>
      ) : (
        <ul className="flex flex-col divide-y divide-line text-sm">
          {resources.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-1.5">
              <button type="button" onClick={() => void open(r)} className="min-h-9 text-start font-semibold text-brand underline">
                {locale === "ar" ? r.title_ar : r.title_en}
              </button>
              <span className="flex items-center gap-2">
                <span className="text-xs text-muted">{t(r.kind === "file" ? "uploaded" : "link")}</span>
                <Button variant="ghost" className="min-h-9 px-3 text-sm text-danger hover:bg-danger-light" onClick={() => void remove(r)}>
                  {t("delete")}
                </Button>
              </span>
            </li>
          ))}
        </ul>
      )}
      <form key={formKey} onSubmit={(e) => void add(e)} className="flex flex-col gap-3 border-t border-line pt-3" noValidate>
        <BilingualScope defaultSource="ar">
          <BilingualField name="title" label={t("title")} idPrefix="attachment" maxLength={200} />
        </BilingualScope>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="attachment-file" className="text-sm font-medium">
            {t("file")}
          </label>
          <input
            id="attachment-file"
            name="file"
            type="file"
            accept={`${COURSE_FILE_ACCEPT.document},${COURSE_FILE_ACCEPT.video}`}
            disabled={busy}
            className="min-h-11 text-sm"
          />
          <p className="text-xs text-muted">{t("fileHint")}</p>
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="attachment-url" className="text-sm font-medium">
            {t("url")}
          </label>
          <input
            id="attachment-url"
            name="url"
            type="url"
            dir="ltr"
            maxLength={1000}
            placeholder="https://"
            disabled={busy}
            className="min-h-11 w-full rounded-lg border border-line bg-white px-3"
          />
        </div>
        {error ? <Alert tone="error">{error}</Alert> : null}
        <Button type="submit" disabled={busy} className="self-start">
          {busy ? t("uploading") : t("add")}
        </Button>
      </form>
    </div>
  );
}

/** Adds a video to a unit, uploaded or linked: it becomes a video lesson in that unit. */
export function UnitVideoForm({ courseId, moduleId, nextOrder }: { courseId: string; moduleId: string; nextOrder: number }) {
  const t = useTranslations("LessonAttachments");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [formKey, setFormKey] = useState(0);

  async function add(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const form = new FormData(e.currentTarget);
    const file = form.get("file") as File | null;
    const chosen = file && file.name ? file : null;
    const url = String(form.get("url") ?? "").trim();
    if (!chosen && !url) return setError(t("nothing"));
    if (chosen && url) return setError(t("oneOnly"));
    if (url && !/^https:\/\/\S+$/.test(url)) return setError(t("https"));
    let path: string | null = null;
    if (chosen) {
      const problem = courseFileProblem("video", chosen);
      if (problem) return setError(t(problem));
      path = courseFilePath(courseId, crypto.randomUUID(), chosen.type);
      if (!path) return setError(t("type"));
    }
    const fallback = chosen ? chosen.name.replace(/\.[^.]+$/, "") : url;
    const name = (String(form.get("name") ?? "").trim() || fallback).slice(0, 200);

    setBusy(true);
    const supabase = createClient();
    const fail = async (lessonId?: string) => {
      // Leave no empty lesson and no uploaded file nobody lists.
      if (lessonId) await supabase.from("lessons").delete().eq("id", lessonId);
      if (path) await supabase.storage.from(COURSE_FILE_BUCKET).remove([path]);
      setBusy(false);
      setError(t("failed"));
    };
    if (chosen && path) {
      const { error: uploadError } = await supabase.storage
        .from(COURSE_FILE_BUCKET)
        .upload(path, chosen, { contentType: chosen.type, upsert: false });
      if (uploadError) {
        setBusy(false);
        return setError(t("failed"));
      }
    }
    const { data: lesson, error: lessonError } = await supabase
      .from("lessons")
      .insert({ module_id: moduleId, title_ar: name, title_en: name, type: "video", sort_order: nextOrder })
      .select("id")
      .single();
    if (lessonError) return fail();
    const { error: dbError } = await supabase.from("lesson_resources").insert({
      lesson_id: lesson.id,
      title_ar: name,
      title_en: name,
      kind: path ? "file" : "link",
      storage_path: path,
      url: path ? null : url,
      sort_order: 1,
    });
    if (dbError) return fail(lesson.id);
    setBusy(false);
    setFormKey((k) => k + 1);
    revalidatePath("/", "layout");
  }

  const id = (field: string) => `unit-video-${field}-${moduleId}`;
  return (
    <form key={formKey} onSubmit={(e) => void add(e)} className="flex flex-col gap-3" noValidate>
      <div className="flex flex-col gap-1.5">
        <label htmlFor={id("name")} className="text-sm font-medium">
          {t("videoName")}
        </label>
        <input id={id("name")} name="name" maxLength={200} dir="auto" disabled={busy} className="min-h-11 w-full rounded-lg border border-line bg-white px-3" />
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor={id("file")} className="text-sm font-medium">
          {t("videoFile")}
        </label>
        <input id={id("file")} name="file" type="file" accept={COURSE_FILE_ACCEPT.video} disabled={busy} className="min-h-11 text-sm" />
        <p className="text-xs text-muted">{t("fileHint")}</p>
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor={id("url")} className="text-sm font-medium">
          {t("videoUrl")}
        </label>
        <input id={id("url")} name="url" type="url" dir="ltr" maxLength={1000} placeholder="https://" disabled={busy} className="min-h-11 w-full rounded-lg border border-line bg-white px-3" />
      </div>
      {error ? <Alert tone="error">{error}</Alert> : null}
      <Button type="submit" variant="secondary" disabled={busy} className="self-start">
        {busy ? t("uploading") : t("addVideo")}
      </Button>
    </form>
  );
}
