"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { BilingualField, BilingualScope } from "@/components/ui/bilingual-field";
import { createClient } from "@/lib/supabase/client";
import {
  COURSE_FILE_ACCEPT,
  COURSE_FILE_BUCKET,
  courseFilePath,
  courseFileProblem,
  formatBytes,
  type CourseFileKind,
} from "@/lib/training-files/course-files";
import { fileTitle, FILE_COLUMNS, type CourseFileRow } from "./shared";

/** Admin > Course > Training files: upload, list and delete the course's PDFs and videos. */
export function CourseFilesAdmin({ courseId }: { courseId: string }) {
  const t = useTranslations("TrainingFiles");
  const locale = useLocale();
  const format = useFormatter();
  const [files, setFiles] = useState<CourseFileRow[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    const { data, error } = await createClient()
      .from("course_files")
      .select(FILE_COLUMNS)
      .eq("course_id", courseId)
      .order("created_at", { ascending: false });
    if (error) return setLoadError(true);
    setLoadError(false);
    setFiles(data ?? []);
  }, [courseId]);

  useEffect(() => {
    // Initial fetch; the state is set once the request returns.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  async function remove(f: CourseFileRow) {
    if (!window.confirm(t("confirmDelete"))) return;
    const supabase = createClient();
    const { error } = await supabase.from("course_files").delete().eq("id", f.id);
    if (error) return setNotice(t("errors.failed"));
    // The row is gone, so no trainee can reach the object any more; remove it too.
    await supabase.storage.from(COURSE_FILE_BUCKET).remove([f.storage_path]);
    setNotice(t("deleted"));
    await load();
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="max-w-3xl text-sm text-muted">{t("intro")}</p>
      {notice ? <Alert tone="success">{notice}</Alert> : null}
      {loadError ? <Alert tone="error">{t("errors.load")}</Alert> : null}
      {(["document", "video"] as const).map((kind) => {
        const rows = (files ?? []).filter((f) => f.kind === kind);
        return (
          <Card key={kind} className="flex flex-col gap-3">
            <h2 className="text-lg font-bold text-brand">{t(kind === "document" ? "documents" : "videos")}</h2>
            {files && rows.length === 0 ? <p className="text-sm text-muted">{t("none")}</p> : null}
            {rows.length > 0 ? (
              <ul className="flex flex-col divide-y divide-line text-sm">
                {rows.map((f) => (
                  <li key={f.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                    <div className="flex min-w-0 flex-col">
                      <span className="font-semibold">{fileTitle(f, locale)}</span>
                      <span className="text-muted">
                        <bdi dir="ltr">{f.file_name}</bdi> · <bdi dir="ltr">{formatBytes(f.size_bytes)}</bdi> ·{" "}
                        {format.dateTime(new Date(f.created_at), { dateStyle: "medium" })}
                      </span>
                    </div>
                    <Button
                      variant="ghost"
                      className="min-h-9 px-3 text-sm text-danger hover:bg-danger-light"
                      onClick={() => void remove(f)}
                    >
                      {t("delete")}
                    </Button>
                  </li>
                ))}
              </ul>
            ) : null}
            <UploadForm
              courseId={courseId}
              kind={kind}
              onDone={async () => {
                setNotice(t("added"));
                await load();
              }}
            />
          </Card>
        );
      })}
    </div>
  );
}

function UploadForm({
  courseId,
  kind,
  onDone,
}: {
  courseId: string;
  kind: CourseFileKind;
  onDone: () => Promise<void>;
}) {
  const t = useTranslations("TrainingFiles");
  const fileRef = useRef<HTMLInputElement>(null);
  const [formKey, setFormKey] = useState(0);
  // The title made from the chosen file's name, in the language it is written in.
  const [seed, setSeed] = useState<{ lang: "ar" | "en"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /** Choosing a file fills the title from its name (unless a title is already typed) and translates it. */
  function pickFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !e.target.form) return;
    const typed = new FormData(e.target.form);
    if (String(typed.get("title_ar") ?? "").trim() || String(typed.get("title_en") ?? "").trim()) return;
    const text = file.name
      .replace(/\.[^.]+$/, "")
      .replace(/_+/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 200);
    if (!text) return;
    setSeed({ lang: /[؀-ۿ]/.test(text) ? "ar" : "en", text });
    setFormKey((k) => k + 1);
  }

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const file = fileRef.current?.files?.[0];
    if (!file) return setError(t("errors.noFile"));
    const problem = courseFileProblem(kind, file);
    if (problem) return setError(t(`errors.${problem}`));
    const id = crypto.randomUUID();
    const path = courseFilePath(courseId, id, file.type);
    if (!path) return setError(t("errors.type"));
    const base = file.name.replace(/\.[^.]+$/, "").slice(0, 200);
    const titles = new FormData(e.currentTarget);
    const ar = String(titles.get("title_ar") ?? "").trim().slice(0, 200);
    const en = String(titles.get("title_en") ?? "").trim().slice(0, 200);

    setBusy(true);
    const supabase = createClient();
    const { error: upErr } = await supabase.storage
      .from(COURSE_FILE_BUCKET)
      .upload(path, file, { contentType: file.type, cacheControl: "3600", upsert: false });
    if (upErr) {
      setBusy(false);
      return setError(t("errors.failed"));
    }
    const { data: auth } = await supabase.auth.getUser();
    const { error: dbErr } = await supabase.from("course_files").insert({
      id,
      course_id: courseId,
      kind,
      title_ar: ar || (en ? null : base),
      title_en: en || null,
      storage_path: path,
      file_name: file.name.slice(0, 200),
      mime_type: file.type,
      size_bytes: file.size,
      created_by: auth.user?.id ?? null,
    });
    if (dbErr) {
      // Do not leave an object nobody lists.
      await supabase.storage.from(COURSE_FILE_BUCKET).remove([path]);
      setBusy(false);
      return setError(t("errors.failed"));
    }
    setBusy(false);
    setSeed(null);
    setFormKey((k) => k + 1); // remounts the title fields, emptying them
    if (fileRef.current) fileRef.current.value = "";
    await onDone();
  }

  return (
    <form onSubmit={(e) => void submit(e)} className="flex flex-col gap-3 border-t border-line pt-3" noValidate>
      <h3 className="font-semibold text-brand">{t(kind === "document" ? "addDocument" : "addVideo")}</h3>
      {/* Type the title in one language; the other is translated and can be corrected. */}
      <BilingualScope key={formKey} defaultSource={seed?.lang ?? "ar"}>
        <BilingualField
          name="title"
          label={t("title")}
          idPrefix={`${kind}-file`}
          maxLength={200}
          defaultValues={seed ? { [seed.lang]: seed.text } : undefined}
          autoTranslate={seed !== null}
        />
      </BilingualScope>
      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${kind}-file`} className="text-sm font-medium">
          {t("file")}
        </label>
        <input
          id={`${kind}-file`}
          ref={fileRef}
          onChange={pickFile}
          type="file"
          accept={COURSE_FILE_ACCEPT[kind]}
          disabled={busy}
          className="min-h-11 text-sm"
        />
        <p className="text-xs text-muted">{t(kind === "document" ? "documentHint" : "videoHint")}</p>
      </div>
      {error ? <Alert tone="error">{error}</Alert> : null}
      <Button type="submit" disabled={busy} className="self-start">
        {busy ? t("uploading") : t("upload")}
      </Button>
    </form>
  );
}
