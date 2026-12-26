"use client";

import { useCallback, useEffect, useState } from "react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ItemMenu } from "@/components/admin/item-menu";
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

/**
 * A course's files of one kind: the list, a "new" button above it, and each item's options.
 * An item is an uploaded file or a link. Videos sit with the lessons, documents under the
 * course's training files.
 */
export function CourseFilesAdmin({ courseId, kind }: { courseId: string; kind: CourseFileKind }) {
  const t = useTranslations("TrainingFiles");
  const locale = useLocale();
  const format = useFormatter();
  const [files, setFiles] = useState<CourseFileRow[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<{ id: string; mode: "file" | "link" } | null>(null);

  const load = useCallback(async () => {
    const { data, error } = await createClient()
      .from("course_files")
      .select(FILE_COLUMNS)
      .eq("course_id", courseId)
      .eq("kind", kind)
      .order("created_at", { ascending: false });
    if (error) return setLoadError(true);
    setLoadError(false);
    setFiles(data ?? []);
  }, [courseId, kind]);

  useEffect(() => {
    // Initial fetch; the state is set once the request returns.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  async function done(message: string) {
    setAdding(false);
    setEditing(null);
    setNotice(message);
    await load();
  }

  async function open(f: CourseFileRow) {
    // Opened before the request, so the browser does not block it as a pop-up.
    const tab = window.open("", "_blank");
    const url = f.url ?? (await createClient().storage.from(COURSE_FILE_BUCKET).createSignedUrl(f.storage_path!, 3600)).data?.signedUrl;
    if (!tab) return;
    if (!url) {
      tab.close();
      return setNotice(t("errors.failed"));
    }
    tab.opener = null;
    tab.location.href = url;
  }

  async function rename(f: CourseFileRow) {
    const title = window.prompt(t("title"), fileTitle(f, locale))?.trim().slice(0, 200);
    if (!title) return;
    const { error } = await createClient().from("course_files").update({ title_ar: title, title_en: title }).eq("id", f.id);
    if (error) return setNotice(t("errors.failed"));
    await done(t("saved"));
  }

  async function remove(f: CourseFileRow) {
    if (!window.confirm(t("confirmDelete"))) return;
    const supabase = createClient();
    const { error } = await supabase.from("course_files").delete().eq("id", f.id);
    if (error) return setNotice(t("errors.failed"));
    // The row is gone, so no trainee can reach the object any more; remove it too.
    if (f.storage_path) await supabase.storage.from(COURSE_FILE_BUCKET).remove([f.storage_path]);
    await done(t("deleted"));
  }

  return (
    <div className="flex flex-col gap-4">
      {notice ? <Alert tone="success">{notice}</Alert> : null}
      {loadError ? <Alert tone="error">{t("errors.load")}</Alert> : null}
      <Card className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold text-brand">{t(kind === "document" ? "documents" : "videos")}</h2>
          <Button
            onClick={() => {
              setNotice(null);
              setEditing(null);
              setAdding(true);
            }}
          >
            {t(kind === "document" ? "addDocument" : "addVideo")}
          </Button>
        </div>
        <p className="max-w-3xl text-sm text-muted">{t(kind === "document" ? "documentIntro" : "videoIntro")}</p>
        {adding ? (
          <FileForm courseId={courseId} kind={kind} onCancel={() => setAdding(false)} onDone={() => done(t("added"))} />
        ) : null}
        {files && files.length === 0 ? <p className="text-sm text-muted">{t("none")}</p> : null}
        {files && files.length > 0 ? (
          <ul className="flex flex-col divide-y divide-line text-sm">
            {files.map((f) => (
              <li key={f.id} className="flex flex-col gap-2 py-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 flex-col">
                    <button type="button" onClick={() => void open(f)} className="text-start font-semibold text-brand underline">
                      {fileTitle(f, locale)}
                    </button>
                    <span className="break-all text-muted">
                      {f.url ? (
                        <bdi dir="ltr">{f.url}</bdi>
                      ) : (
                        <>
                          <bdi dir="ltr">{f.file_name}</bdi> · <bdi dir="ltr">{formatBytes(f.size_bytes ?? 0)}</bdi>
                        </>
                      )}{" "}
                      · {format.dateTime(new Date(f.created_at), { dateStyle: "medium" })}
                    </span>
                  </div>
                  <ItemMenu
                    items={[
                      { label: t("rename"), onSelect: () => void rename(f) },
                      { label: t("changeLink"), onSelect: () => setEditing({ id: f.id, mode: "link" }) },
                      { label: t("changeFile"), onSelect: () => setEditing({ id: f.id, mode: "file" }) },
                      { label: t("delete"), danger: true, onSelect: () => void remove(f) },
                    ]}
                  />
                </div>
                {editing?.id === f.id ? (
                  <FileForm
                    key={editing.mode}
                    courseId={courseId}
                    kind={kind}
                    existing={f}
                    mode={editing.mode}
                    onCancel={() => setEditing(null)}
                    onDone={() => done(t("saved"))}
                  />
                ) : null}
              </li>
            ))}
          </ul>
        ) : null}
      </Card>
    </div>
  );
}

const FIELD = "min-h-11 w-full rounded-lg border border-line bg-white px-3";

/** A new item (name, then a file or a link), or a new file or link for an existing one. */
function FileForm({
  courseId,
  kind,
  existing,
  mode,
  onCancel,
  onDone,
}: {
  courseId: string;
  kind: CourseFileKind;
  existing?: CourseFileRow;
  mode?: "file" | "link";
  onCancel: () => void;
  onDone: () => Promise<void>;
}) {
  const t = useTranslations("TrainingFiles");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const id = (field: string) => `${kind}-${existing?.id ?? "new"}-${field}`;

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const form = new FormData(e.currentTarget);
    const picked = form.get("file") as File | null;
    const file = picked && picked.name ? picked : null;
    const url = String(form.get("url") ?? "").trim();
    if (!file && !url) return setError(t("errors.noFile"));
    if (file && url) return setError(t("errors.oneOnly"));
    if (url && !/^https:\/\/\S+$/.test(url)) return setError(t("errors.https"));
    const rowId = existing?.id ?? crypto.randomUUID();
    let path: string | null = null;
    if (file) {
      const problem = courseFileProblem(kind, file);
      if (problem) return setError(t(`errors.${problem}`));
      path = courseFilePath(courseId, rowId, file.type);
      if (!path) return setError(t("errors.type"));
    }

    setBusy(true);
    const supabase = createClient();
    const bucket = supabase.storage.from(COURSE_FILE_BUCKET);
    const fail = () => {
      setBusy(false);
      setError(t("errors.failed"));
    };
    if (file && path) {
      const { error: upErr } = await bucket.upload(path, file, {
        contentType: file.type,
        cacheControl: "0",
        upsert: path === existing?.storage_path,
      });
      if (upErr) return fail();
    }
    const content = {
      storage_path: path,
      url: path ? null : url,
      file_name: file ? file.name.slice(0, 200) : null,
      mime_type: file ? file.type : null,
      size_bytes: file ? file.size : null,
    };
    let dbError;
    if (existing) {
      dbError = (await supabase.from("course_files").update(content).eq("id", existing.id)).error;
    } else {
      const fallback = file ? file.name.replace(/\.[^.]+$/, "") : url;
      const title = (String(form.get("title") ?? "").trim() || fallback).slice(0, 200);
      const { data: auth } = await supabase.auth.getUser();
      dbError = (
        await supabase.from("course_files").insert({
          id: rowId,
          course_id: courseId,
          kind,
          title_ar: title,
          title_en: title,
          created_by: auth.user?.id ?? null,
          ...content,
        })
      ).error;
    }
    if (dbError) {
      // Do not leave an object nobody lists.
      if (path && path !== existing?.storage_path) await bucket.remove([path]);
      return fail();
    }
    // The file that was replaced is no longer listed anywhere.
    if (existing?.storage_path && existing.storage_path !== path) await bucket.remove([existing.storage_path]);
    await onDone();
  }

  return (
    <form onSubmit={(e) => void submit(e)} className="flex flex-col gap-3 rounded-lg border border-line p-3" noValidate>
      {existing ? null : (
        <div className="flex flex-col gap-1.5">
          <label htmlFor={id("title")} className="text-sm font-medium">
            {t("title")}
          </label>
          <input id={id("title")} name="title" dir="auto" maxLength={200} disabled={busy} className={FIELD} />
        </div>
      )}
      {mode !== "link" ? (
        <div className="flex flex-col gap-1.5">
          <label htmlFor={id("file")} className="text-sm font-medium">
            {t("file")}
          </label>
          <input id={id("file")} name="file" type="file" accept={COURSE_FILE_ACCEPT[kind]} disabled={busy} className="min-h-11 text-sm" />
          <p className="text-xs text-muted">{t(kind === "document" ? "documentHint" : "videoHint")}</p>
        </div>
      ) : null}
      {mode !== "file" ? (
        <div className="flex flex-col gap-1.5">
          <label htmlFor={id("url")} className="text-sm font-medium">
            {t(mode ? "url" : "orUrl")}
          </label>
          <input
            id={id("url")}
            name="url"
            type="url"
            dir="ltr"
            maxLength={1000}
            placeholder="https://"
            defaultValue={existing?.url ?? ""}
            disabled={busy}
            className={FIELD}
          />
        </div>
      ) : null}
      {error ? <Alert tone="error">{error}</Alert> : null}
      <div className="flex gap-2">
        <Button type="submit" disabled={busy}>
          {busy ? t("uploading") : t("save")}
        </Button>
        <Button variant="ghost" disabled={busy} onClick={onCancel}>
          {t("cancel")}
        </Button>
      </div>
    </form>
  );
}
