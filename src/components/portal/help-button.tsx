"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { usePathname } from "@/i18n/navigation";
import { usePlatform } from "@/lib/site/platform";
import { helpFor } from "@/lib/help/content";

/** A floating "Help" button on every portal screen; it opens the help for the screen you are on. */
export function HelpButton() {
  const t = useTranslations("Help");
  const locale = useLocale();
  const pathname = usePathname();
  // The help is open for one screen only: moving to another screen closes it.
  const [openFor, setOpenFor] = useState<string | null>(null);
  const open = openFor === pathname;
  const setOpen = (v: boolean) => setOpenFor(v ? pathname : null);
  const entry = helpFor(pathname, locale);
  const shown = usePlatform().isOn("platform.help");

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpenFor(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  if (!entry || !shown) return null;
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-controls="screen-help"
        className="fixed bottom-4 end-4 z-40 inline-flex min-h-11 items-center gap-2 rounded-full bg-brand px-4 text-sm font-semibold text-white shadow-lg hover:bg-brand-2 print:hidden"
      >
        <span aria-hidden="true" className="grid size-6 place-items-center rounded-full bg-white/20">
          ?
        </span>
        {t("button")}
      </button>
      {open ? (
        <section
          id="screen-help"
          role="dialog"
          aria-label={t("heading", { title: entry.title })}
          className="fixed bottom-20 end-4 z-40 flex max-h-[70dvh] w-[min(24rem,calc(100vw-2rem))] flex-col gap-3 overflow-y-auto rounded-2xl border border-line bg-white p-5 shadow-xl print:hidden"
        >
          <div className="flex items-start justify-between gap-3">
            <h2 className="text-base font-bold text-brand">{entry.title}</h2>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label={t("close")}
              className="rounded-md px-2 text-lg leading-none text-muted hover:text-brand"
            >
              ×
            </button>
          </div>
          <p className="text-sm">{entry.about}</p>
          <div>
            <p className="mb-1 text-sm font-semibold text-brand">{t("steps")}</p>
            <ol className="ms-5 list-decimal space-y-1 text-sm">
              {entry.steps.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ol>
          </div>
        </section>
      ) : null}
    </>
  );
}
