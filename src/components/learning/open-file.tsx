"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { createClient } from "@/lib/supabase/client";
import { COURSE_FILE_BUCKET } from "@/lib/training-files/course-files";
import { safeHttpsUrl } from "@/lib/learning/embed";
import { DocumentViewer } from "./document-viewer";
import { noticeImage } from "@/lib/learning/notice-image";

/** An address of a copy of the document with the reader's name and today's date on every page. */
async function stampedCopy(address: string, notice: (name: string, date: string) => string, rtl: boolean) {
  const supabase = createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const { data: me } = await supabase
    .from("profiles")
    .select("full_name_ar, full_name_en")
    .eq("id", auth?.claims?.sub ?? "")
    .single();
  const name = me?.full_name_en || me?.full_name_ar;
  if (!name) throw new Error("reader");
  const file = await fetch(address);
  if (!file.ok) throw new Error("file");
  const date = new Date().toLocaleDateString("en-CA");
  // Loaded only when a document is opened.
  const { stampPdf } = await import("@/lib/learning/stamp-pdf");
  const bytes = await stampPdf(await file.arrayBuffer(), await noticeImage(notice(name, date), rtl));
  return URL.createObjectURL(new Blob([bytes as BlobPart], { type: "application/pdf" }));
}

/** A link, or an uploaded file opened through a short-lived address. A document is stamped first. */
export function OpenFile({
  title,
  url,
  path,
  fileName,
}: {
  title: string;
  url: string | null;
  path: string | null;
  /** The name the file was uploaded with; the download keeps it. */
  fileName?: string | null;
}) {
  const t = useTranslations("Trainee");
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [shown, setShown] = useState<{ src: string; name: string } | null>(null);
  const rtl = useLocale() === "ar";
  const link = safeHttpsUrl(url);
  if (link)
    return (
      <a href={link} target="_blank" rel="noopener noreferrer">
        {title}
      </a>
    );

  async function open() {
    setFailed(false);
    const document_ = !!path?.toLowerCase().endsWith(".pdf");
    // Opened at once, so the browser does not treat it as a pop-up. A document is shown here instead.
    const tab = document_ ? null : window.open("", "_blank");
    const { data } = path
      ? await createClient().storage.from(COURSE_FILE_BUCKET).createSignedUrl(path, 3600)
      : { data: null };
    if (!data || (!document_ && !tab)) {
      tab?.close();
      setFailed(true);
      return;
    }
    if (tab) {
      tab.opener = null;
      tab.location.href = data.signedUrl;
      return;
    }
    setBusy(true);
    try {
      // \u2068 and \u2069 keep a Latin name and the date from reordering the Arabic sentence.
      const copy = await stampedCopy(
        data.signedUrl,
        (name, date) => t("stamp", { name: `\u2068${name}\u2069`, date: `\u2068${date}\u2069` }),
        rtl,
      );
      const name = fileName?.trim() || title;
      setShown({ src: copy, name: /\.pdf$/i.test(name) ? name : `${name}.pdf` });
    } catch {
      setFailed(true);
    }
    setBusy(false);
  }

  return (
    <span>
      <button type="button" onClick={open} disabled={busy} className="text-start text-brand underline disabled:opacity-50">
        {title}
      </button>
      {failed ? <span className="ms-2 text-sm text-danger">{t("openFailed")}</span> : null}
      {shown ? (
        <DocumentViewer
          src={shown.src}
          name={shown.name}
          onClose={() => {
            URL.revokeObjectURL(shown.src);
            setShown(null);
          }}
        />
      ) : null}
    </span>
  );
}
