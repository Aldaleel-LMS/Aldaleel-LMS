"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { revalidatePath } from "@/lib/runtime/cache";
import { COURSE_FILE_ACCEPT, COURSE_FILE_BUCKET, courseFilePath, courseFileProblem } from "@/lib/training-files/course-files";

const FIELD = "min-h-11 w-full rounded-lg border border-line bg-white px-3";

/**
 * Uploads a video, or saves a link to one. With `lessonId` it is added to that lesson;
 * with `moduleId` it becomes a new video lesson in that unit.
 */
export function VideoForm({
  courseId,
  mode,
  moduleId,
  lessonId,
  nextOrder,
}: {
  courseId: string;
  mode: "file" | "link";
  moduleId?: string;
  lessonId?: string;
  nextOrder: number;
}) {
  const t = useTranslations("LessonAttachments");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [formKey, setFormKey] = useState(0);

  async function add(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setDone(false);
    const form = new FormData(e.currentTarget);
    const file = form.get("file") as File | null;
    const chosen = file && file.name ? file : null;
    const url = String(form.get("url") ?? "").trim();
    if (mode === "file" ? !chosen : !url) return setError(t("nothing"));
    if (mode === "link" && !/^https:\/\/\S+$/.test(url)) return setError(t("https"));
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
    let target = lessonId;
    const fail = async () => {
      // Leave no empty lesson and no uploaded file nobody lists.
      if (!lessonId && target) await supabase.from("lessons").delete().eq("id", target);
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
    if (!target) {
      const { data, error: lessonError } = await supabase
        .from("lessons")
        .insert({ module_id: moduleId!, title_ar: name, title_en: name, type: "video", sort_order: nextOrder })
        .select("id")
        .single();
      if (lessonError) return fail();
      target = data.id;
    }
    const { error: dbError } = await supabase.from("lesson_resources").insert({
      lesson_id: target,
      title_ar: name,
      title_en: name,
      kind: path ? "file" : "link",
      storage_path: path,
      url: path ? null : url,
      sort_order: lessonId ? nextOrder : 1,
    });
    if (dbError) return fail();
    setBusy(false);
    setDone(true);
    setFormKey((k) => k + 1);
    revalidatePath("/", "layout");
  }

  const id = (field: string) => `video-${field}-${lessonId ?? moduleId}-${mode}`;
  return (
    <form key={formKey} onSubmit={(e) => void add(e)} className="flex flex-col gap-3" noValidate>
      <div className="flex flex-col gap-1.5">
        <label htmlFor={id("name")} className="text-sm font-medium">
          {t("videoName")}
        </label>
        <input id={id("name")} name="name" maxLength={200} dir="auto" disabled={busy} className={FIELD} />
      </div>
      {mode === "file" ? (
        <div className="flex flex-col gap-1.5">
          <label htmlFor={id("file")} className="text-sm font-medium">
            {t("videoFile")}
          </label>
          <input id={id("file")} name="file" type="file" accept={COURSE_FILE_ACCEPT.video} disabled={busy} className="min-h-11 text-sm" />
          <p className="text-xs text-muted">{t("fileHint")}</p>
        </div>
      ) : (
        <div className="flex flex-col gap-1.5">
          <label htmlFor={id("url")} className="text-sm font-medium">
            {t("videoUrl")}
          </label>
          <input id={id("url")} name="url" type="url" dir="ltr" maxLength={1000} placeholder="https://" disabled={busy} className={FIELD} />
        </div>
      )}
      {error ? <Alert tone="error">{error}</Alert> : null}
      {done ? <Alert tone="success">{t("videoAdded")}</Alert> : null}
      <Button type="submit" variant="secondary" disabled={busy} className="self-start">
        {busy ? t("uploading") : t("addVideo")}
      </Button>
    </form>
  );
}
