"use client";

import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { useLocale, useTranslations } from "next-intl";
import { usePathname, useRouter } from "@/i18n/navigation";
import type { Role } from "@/lib/auth/roles";
import { searchFeatures, visibleFeatures, type Feature } from "@/lib/search/features";
import ar from "@/messages/ar.json";
import en from "@/messages/en.json";

type ItemId = keyof typeof ar.Search.items;
const ITEMS = { ar: ar.Search.items, en: en.Search.items } as const;

/** True when the key press happens while the person is typing in a field. */
function isTyping(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el) return false;
  return el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName);
}

/**
 * Site-wide search over the app's pages and features (Ctrl+K, ⌘K or "/").
 * It only lists what the signed-in roles may open; the portal guards still check every page.
 * `roles` is null for a signed-out visitor.
 */
export function FeatureSearch({ roles }: { roles: Role[] | null }) {
  const t = useTranslations("Search");
  const locale = useLocale() === "en" ? "en" : "ar";
  const other = locale === "ar" ? "en" : "ar";
  const router = useRouter();
  const pathname = usePathname();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listId = useId();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);

  const roleKey = roles === null ? "guest" : roles.join(",");
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const allowed = useMemo(() => visibleFeatures(roles), [roleKey]);
  const results = useMemo(
    () =>
      searchFeatures(allowed, query, (f: Feature) => {
        const own = ITEMS[locale][f.id as ItemId];
        const alt = ITEMS[other][f.id as ItemId];
        // The other language's words also match, so "PMP" or "شهادات" work in either interface.
        return { title: own?.title ?? f.id, keywords: `${own?.keywords ?? ""} ${alt?.title ?? ""} ${alt?.keywords ?? ""}` };
      }),
    [allowed, query, locale, other],
  );

  function open() {
    setQuery("");
    setActive(0);
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
    inputRef.current?.focus();
  }

  function close() {
    dialogRef.current?.close();
  }

  function go(feature: Feature | undefined) {
    if (!feature) return;
    close();
    router.push(feature.href);
  }

  // Global shortcut: Ctrl+K / ⌘K anywhere, "/" when not typing.
  useEffect(() => {
    function onKey(e: globalThis.KeyboardEvent) {
      const k = e.key.toLowerCase();
      if ((e.ctrlKey || e.metaKey) && !e.altKey && (k === "k" || e.code === "KeyK")) {
        e.preventDefault();
        if (dialogRef.current?.open) close();
        else open();
      } else if (k === "/" && !e.ctrlKey && !e.metaKey && !e.altKey && !isTyping(e.target)) {
        e.preventDefault();
        open();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // A followed link closes the dialog.
  useEffect(() => {
    close();
  }, [pathname]);

  // Keep the highlighted option in view.
  useEffect(() => {
    document.getElementById(`${listId}-${active}`)?.scrollIntoView({ block: "nearest" });
  }, [active, listId]);

  function onInputKey(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((i) => (results.length ? (i + 1) % results.length : 0));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => (results.length ? (i - 1 + results.length) % results.length : 0));
    } else if (e.key === "Home") {
      e.preventDefault();
      setActive(0);
    } else if (e.key === "End") {
      e.preventDefault();
      setActive(Math.max(results.length - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      go(results[active]);
    }
  }

  const current = Math.min(active, Math.max(results.length - 1, 0));

  return (
    <>
      <button
        type="button"
        onClick={open}
        aria-haspopup="dialog"
        aria-keyshortcuts="Control+K Meta+K /"
        title={t("open")}
        data-testid="feature-search-open"
        className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-line bg-white px-2.5 text-sm text-muted hover:border-brand-2 hover:text-brand"
      >
        <svg aria-hidden="true" viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="8.5" cy="8.5" r="5.5" />
          <path d="m13 13 4.5 4.5" strokeLinecap="round" />
        </svg>
        <span className="sr-only">{t("open")}</span>
        <kbd dir="ltr" className="hidden rounded border border-line bg-canvas px-1.5 py-0.5 font-sans text-xs 2xl:inline">
          {t("shortcut")}
        </kbd>
      </button>

      <dialog
        ref={dialogRef}
        aria-label={t("label")}
        data-testid="feature-search"
        onClick={(e) => {
          if (e.target === e.currentTarget) close();
        }}
        className="mx-auto mt-[10vh] w-[min(40rem,calc(100vw-2rem))] max-w-none rounded-xl border border-line bg-white p-0 text-ink shadow-2xl backdrop:bg-brand-deep/40"
      >
        <div className="flex items-center gap-2 border-b border-line px-4">
          <svg aria-hidden="true" viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" className="shrink-0 text-muted">
            <circle cx="8.5" cy="8.5" r="5.5" />
            <path d="m13 13 4.5 4.5" strokeLinecap="round" />
          </svg>
          <input
            ref={inputRef}
            type="text"
            role="combobox"
            aria-expanded="true"
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={results.length ? `${listId}-${current}` : undefined}
            aria-label={t("label")}
            placeholder={t("placeholder")}
            autoComplete="off"
            spellCheck={false}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActive(0);
            }}
            onKeyDown={onInputKey}
            className="min-h-14 w-full bg-transparent text-base outline-none placeholder:text-muted"
          />
          <button
            type="button"
            onClick={close}
            className="shrink-0 rounded-md px-2 py-1 text-sm text-muted hover:bg-brand-light hover:text-brand"
          >
            {t("close")}
          </button>
        </div>

        <p className="sr-only" role="status" aria-live="polite">
          {query ? t("results", { count: results.length }) : ""}
        </p>

        {results.length === 0 ? (
          <p className="px-4 py-8 text-center text-muted">{t("empty", { query })}</p>
        ) : (
          <ul id={listId} role="listbox" aria-label={t("label")} className="max-h-[60vh] overflow-y-auto p-2">
            {results.map((f, i) => {
              const text = ITEMS[locale][f.id as ItemId];
              const selected = i === current;
              return (
                <li
                  key={f.id}
                  id={`${listId}-${i}`}
                  role="option"
                  aria-selected={selected}
                  onMouseMove={() => setActive(i)}
                  onClick={() => go(f)}
                  className={`flex cursor-pointer items-center justify-between gap-3 rounded-lg px-3 py-2.5 ${
                    selected ? "bg-brand text-white" : "text-ink"
                  }`}
                >
                  <span className="font-medium">{text?.title ?? f.id}</span>
                  <span className={`shrink-0 text-xs ${selected ? "text-white/85" : "text-muted"}`}>
                    {t(`groups.${f.group}`)}
                  </span>
                </li>
              );
            })}
          </ul>
        )}

        <p className="hidden border-t border-line px-4 py-2 text-xs text-muted sm:block">{t("hint")}</p>
      </dialog>
    </>
  );
}
