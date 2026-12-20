"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";

type Tip = "tipPublic" | "tipLearn" | "tipAdmin" | "tipRegistration" | "tipTrainer" | "tipAuth";

/** A one-line "how to use this page" tip chosen from the current path. */
function tipFor(pathname: string): Tip {
  if (pathname.startsWith("/auth")) return "tipAuth";
  if (pathname.startsWith("/admin/registration")) return "tipRegistration";
  if (pathname.startsWith("/admin")) return "tipAdmin";
  if (pathname.startsWith("/trainer")) return "tipTrainer";
  if (pathname.startsWith("/learn") || pathname.startsWith("/account")) return "tipLearn";
  return "tipPublic";
}

/** Floating "?" button on every page: a short tip for this page plus links to FAQ and Contact. */
export function HelpMenu() {
  const t = useTranslations("Help");
  const pathname = usePathname();
  // The menu is open for one path only, so following a link closes it.
  const [openAt, setOpenAt] = useState<string | null>(null);
  const open = openAt === pathname;
  const setOpen = (v: boolean | ((x: boolean) => boolean)) =>
    setOpenAt((cur) => ((typeof v === "function" ? v(cur === pathname) : v) ? pathname : null));
  const root = useRef<HTMLDivElement>(null);

  // Escape or a click elsewhere closes it.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const onClick = (e: MouseEvent) => {
      if (root.current && !root.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onClick);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onClick);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const link = "rounded-lg px-3 py-2 text-ink no-underline hover:bg-brand-light";
  return (
    <div ref={root} className="fixed bottom-4 end-4 z-40 print:hidden">
      {open ? (
        <div
          id="help-menu"
          role="dialog"
          aria-label={t("title")}
          className="absolute bottom-full end-0 mb-2 flex w-72 max-w-[calc(100vw-2rem)] flex-col gap-1 rounded-xl border border-line bg-white p-3 text-sm shadow-lg"
        >
          <p className="px-3 pt-1 font-semibold text-brand">{t("thisPage")}</p>
          <p className="px-3 pb-2 text-muted">{t(tipFor(pathname))}</p>
          <Link href="/faq" className={link}>
            {t("faq")}
          </Link>
          <Link href="/contact" className={link}>
            {t("contact")}
          </Link>
        </div>
      ) : null}
      <button
        type="button"
        aria-expanded={open}
        aria-controls="help-menu"
        aria-label={open ? t("close") : t("label")}
        onClick={() => setOpen((v) => !v)}
        className="flex size-12 items-center justify-center rounded-full bg-brand text-xl font-bold text-white shadow-lg hover:bg-brand-2"
      >
        <span aria-hidden="true">{open ? "×" : "?"}</span>
      </button>
    </div>
  );
}
