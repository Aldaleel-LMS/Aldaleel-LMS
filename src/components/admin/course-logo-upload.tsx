"use client";

import { useId, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "@/lib/runtime/cache";
import {
  COURSE_LOGO_BUCKET,
  COURSE_LOGO_MAX_BYTES,
  COURSE_LOGO_TYPES,
  isCourseLogoPath,
  newCourseLogoPath,
} from "@/lib/catalog/course-logos";
import { CourseLogoMark } from "@/components/content/course-logo";
import { Alert } from "@/components/ui/alert";
import { buttonStyles } from "@/components/ui/button";

type Status = {
  tone: "success" | "error";
  key: "uploaded" | "removed" | "badType" | "tooBig" | "failed" | "notReady";
};

/**
 * Admin upload of a course's logo. The file goes to the public course-logos
 * bucket under the course's id; courses.logo_path then points at it, and the
 * previous file is removed. Storage policies let only catalog managers write.
 */
export function CourseLogoUpload({
  courseId,
  slug,
  logoPath,
}: {
  courseId: string;
  slug: string;
  logoPath: string | null;
}) {
  const t = useTranslations("Admin.logo");
  const inputId = useId();
  const input = useRef<HTMLInputElement>(null);
  const [current, setCurrent] = useState<string | null>(logoPath);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<Status | null>(null);

  async function save(next: string | null) {
    const supabase = await createClient();
    const { error } = await supabase.from("courses").update({ logo_path: next }).eq("id", courseId);
    if (error) {
      // 42703: the logo column does not exist yet (database update not run).
      setStatus({
        tone: "error",
        key: error.code === "42703" || error.code === "PGRST204" ? "notReady" : "failed",
      });
      return false;
    }
    if (isCourseLogoPath(current) && current !== next) {
      await supabase.storage.from(COURSE_LOGO_BUCKET).remove([current]);
    }
    setCurrent(next);
    revalidatePath("/", "layout");
    return true;
  }

  async function upload(file: File) {
    setStatus(null);
    if (!(file.type in COURSE_LOGO_TYPES)) return setStatus({ tone: "error", key: "badType" });
    if (file.size > COURSE_LOGO_MAX_BYTES) return setStatus({ tone: "error", key: "tooBig" });
    const path = newCourseLogoPath(courseId, file.type);
    if (!path) return setStatus({ tone: "error", key: "badType" });
    setBusy(true);
    try {
      const supabase = await createClient();
      const { error } = await supabase.storage
        .from(COURSE_LOGO_BUCKET)
        .upload(path, file, { contentType: file.type, cacheControl: "31536000", upsert: false });
      if (error) {
        setStatus({ tone: "error", key: /bucket not found/i.test(error.message) ? "notReady" : "failed" });
        return;
      }
      if (await save(path)) setStatus({ tone: "success", key: "uploaded" });
      else await supabase.storage.from(COURSE_LOGO_BUCKET).remove([path]);
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  async function remove() {
    setStatus(null);
    setBusy(true);
    try {
      if (await save(null)) setStatus({ tone: "success", key: "removed" });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-4">
        <CourseLogoMark slug={slug} logoPath={current} size="lg" />
        <div className="flex flex-col gap-2">
          <label htmlFor={inputId} className="text-sm font-medium">
            {current ? t("replace") : t("upload")}
          </label>
          <input
            ref={input}
            id={inputId}
            type="file"
            accept={Object.keys(COURSE_LOGO_TYPES).join(",")}
            disabled={busy}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void upload(file);
            }}
            className="text-sm file:me-3 file:min-h-11 file:rounded-lg file:border file:border-line file:bg-white file:px-4 file:font-semibold file:text-brand"
          />
          <p className="text-xs text-muted">{t("hint")}</p>
          {current ? (
            <button
              type="button"
              onClick={remove}
              disabled={busy}
              className={`${buttonStyles.ghost} self-start`}
            >
              {t("remove")}
            </button>
          ) : (
            <p className="text-xs text-muted">{t("badgeNote")}</p>
          )}
        </div>
      </div>
      {busy ? (
        <p className="text-sm text-muted" role="status">
          {t("working")}
        </p>
      ) : null}
      {status ? <Alert tone={status.tone}>{t(status.key)}</Alert> : null}
    </div>
  );
}
