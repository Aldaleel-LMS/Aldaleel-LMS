"use client";

import { useEffect } from "react";
import { useTranslations } from "next-intl";
import { buttonStyles } from "@/components/ui/button";

/**
 * A document read inside the platform: a way back, a download under its own name, and no
 * browser toolbar, so there are no drawing or editing tools on the screen.
 */
export function DocumentViewer({ src, name, onClose }: { src: string; name: string; onClose: () => void }) {
  const t = useTranslations("Trainee");
  const nav = useTranslations("Nav");

  useEffect(() => {
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", escape);
    return () => document.removeEventListener("keydown", escape);
  }, [onClose]);

  return (
    <div role="dialog" aria-modal="true" aria-label={name} className="fixed inset-0 z-50 flex flex-col bg-white">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-3 py-2">
        <button type="button" autoFocus onClick={onClose} className={buttonStyles.secondary}>
          {nav("back")}
        </button>
        <p className="min-w-0 flex-1 truncate font-semibold text-brand">
          <bdi>{name}</bdi>
        </p>
        <a href={src} download={name} className={buttonStyles.primary}>
          {t("download")}
        </a>
      </div>
      {/* Phones whose browser cannot show a PDF are told to use the download. */}
      {navigator.pdfViewerEnabled === false ? (
        <p className="p-6 text-center">{t("noViewer")}</p>
      ) : (
        <iframe src={`${src}#toolbar=0&navpanes=0`} title={name} className="w-full flex-1" />
      )}
    </div>
  );
}
