"use client";

import { useEffect, useRef, useState } from "react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { COURSE_FILE_BUCKET, downloadName, formatBytes } from "@/lib/training-files/course-files";
import { stampFacts, stampPdf } from "@/lib/training-files/stamp-pdf";
import { renderStampImages } from "@/lib/training-files/stamp-canvas";
import { fileTitle, FILE_COLUMNS, type CourseFileRow } from "./shared";

function save(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

/**
 * The trainee's training files. The list and the downloads go through row level
 * security and the private bucket's policy, so a trainee without course access
 * gets nothing here even if this component were shown.
 */
export function CourseFilesLearn({
  courseId,
  courseTitle,
  traineeName,
}: {
  courseId: string;
  courseTitle: string;
  traineeName: string;
}) {
  const t = useTranslations("TrainingFiles");
  const locale = useLocale();
  const format = useFormatter();
  const [files, setFiles] = useState<CourseFileRow[] | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [watching, setWatching] = useState<{ id: string; url: string } | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const retried = useRef(false);

  useEffect(() => {
    let live = true;
    void createClient()
      .from("course_files")
      .select(FILE_COLUMNS)
      .eq("course_id", courseId)
      .order("created_at", { ascending: true })
      .then(({ data }) => {
        if (live) setFiles(data ?? []);
      });
    return () => {
      live = false;
    };
  }, [courseId]);

  /** Short-lived signed link, inline (no attachment header); the bucket is private and checks course access. */
  async function sign(f: CourseFileRow) {
    const { data, error: e } = await createClient()
      .storage.from(COURSE_FILE_BUCKET)
      .createSignedUrl(f.storage_path, 1800);
    if (e || !data) throw new Error("denied");
    return data.signedUrl;
  }

  async function watch(f: CourseFileRow) {
    setError(null);
    if (watching?.id === f.id) return setWatching(null);
    setBusyId(f.id);
    try {
      retried.current = false;
      setWatching({ id: f.id, url: await sign(f) });
    } catch {
      setError(t("errors.watchFailed"));
    } finally {
      setBusyId(null);
    }
  }

  /** When the link expires mid-way, sign a new one once and carry on from the same second. */
  async function renew(f: CourseFileRow) {
    if (retried.current) return setError(t("errors.watchFailed"));
    retried.current = true;
    const at = videoRef.current?.currentTime ?? 0;
    try {
      const url = await sign(f);
      setWatching({ id: f.id, url });
      requestAnimationFrame(() => {
        if (videoRef.current) videoRef.current.currentTime = at;
      });
    } catch {
      setError(t("errors.watchFailed"));
    }
  }

  async function download(f: CourseFileRow) {
    setError(null);
    setBusyId(f.id);
    try {
      const storage = createClient().storage.from(COURSE_FILE_BUCKET);
      const name = downloadName(fileTitle(f, locale), f.file_name);
      const { data: blob, error: e } = await storage.download(f.storage_path);
      if (e || !blob) throw new Error("denied");
      let bytes: Uint8Array;
      try {
        const today = format.dateTime(new Date(), { dateStyle: "medium", timeZone: "Africa/Tripoli" });
        const facts = stampFacts(
          { name: traineeName, course: courseTitle, date: today },
          { name: t("stamp.name"), course: t("stamp.course"), date: t("stamp.date") },
        );
        const images = await renderStampImages(facts, traineeName, locale === "ar");
        bytes = await stampPdf(await blob.arrayBuffer(), images);
      } catch {
        // Never hand out the unstamped original when the stamp cannot be applied.
        throw new Error("stamp");
      }
      save(new Blob([bytes as BlobPart], { type: "application/pdf" }), name);
    } catch (err) {
      setError(err instanceof Error && err.message === "stamp" ? t("errors.stamp") : t("errors.downloadFailed"));
    } finally {
      setBusyId(null);
    }
  }

  if (files === null) return null;
  return (
    <section className="flex flex-col gap-3" aria-labelledby="training-files">
      <h2 id="training-files" className="text-lg font-bold text-brand">
        {t("learnTitle")}
      </h2>
      {error ? <Alert tone="error">{error}</Alert> : null}
      {files.length === 0 ? (
        <p className="text-sm text-muted">{t("learnNone")}</p>
      ) : (
        <>
          {files.some((f) => f.kind === "document") ? (
            <p className="text-xs text-muted">{t("stampNote")}</p>
          ) : null}
          <ul className="flex flex-col divide-y divide-line rounded-xl border border-line bg-white text-sm">
            {files.map((f) => (
              <li key={f.id} className="flex flex-wrap items-center justify-between gap-2 p-3">
                <div className="flex min-w-0 flex-col">
                  <span className="font-semibold">{fileTitle(f, locale)}</span>
                  <span className="text-muted">
                    {t(f.kind === "document" ? "kindDocument" : "kindVideo")} ·{" "}
                    <bdi dir="ltr">{formatBytes(f.size_bytes)}</bdi>
                  </span>
                </div>
                <Button
                  variant="secondary"
                  className="min-h-9 px-3 text-sm"
                  disabled={busyId !== null}
                  onClick={() => void (f.kind === "video" ? watch(f) : download(f))}
                >
                  {busyId === f.id
                    ? t("preparing")
                    : f.kind === "video"
                      ? t(watching?.id === f.id ? "closeVideo" : "watch")
                      : t("download")}
                </Button>
                {watching?.id === f.id ? (
                  <video
                    ref={videoRef}
                    key={f.id}
                    src={watching.url}
                    controls
                    autoPlay
                    playsInline
                    controlsList="nodownload noplaybackrate"
                    disablePictureInPicture
                    disableRemotePlayback
                    onContextMenu={(e) => e.preventDefault()}
                    onError={() => void renew(f)}
                    className="aspect-video w-full rounded-lg bg-black"
                  />
                ) : null}
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
