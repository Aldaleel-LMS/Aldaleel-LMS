"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { createClient } from "@/lib/supabase/client";
import { COURSE_FILE_BUCKET } from "@/lib/training-files/course-files";
import { safeHttpsUrl } from "@/lib/learning/embed";

/** A link, or an uploaded file opened through a short-lived address. */
export function OpenFile({ title, url, path }: { title: string; url: string | null; path: string | null }) {
  const t = useTranslations("Trainee");
  const [failed, setFailed] = useState(false);
  const link = safeHttpsUrl(url);
  if (link)
    return (
      <a href={link} target="_blank" rel="noopener noreferrer">
        {title}
      </a>
    );

  async function open() {
    setFailed(false);
    // Opened at once, so the browser does not treat it as a pop-up.
    const tab = window.open("", "_blank");
    const { data } = path
      ? await createClient().storage.from(COURSE_FILE_BUCKET).createSignedUrl(path, 3600)
      : { data: null };
    if (!data || !tab) {
      tab?.close();
      setFailed(true);
      return;
    }
    tab.opener = null;
    tab.location.href = data.signedUrl;
  }

  return (
    <span>
      <button type="button" onClick={open} className="text-start text-brand underline">
        {title}
      </button>
      {failed ? <span className="ms-2 text-sm text-danger">{t("openFailed")}</span> : null}
    </span>
  );
}
