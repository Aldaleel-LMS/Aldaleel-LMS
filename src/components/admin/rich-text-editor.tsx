"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { TextareaHTMLAttributes } from "react";
import { useTranslations } from "next-intl";
import { useFieldError } from "@/components/ui/action-form";
import { RichText } from "@/components/content/rich-text";

type Props = {
  name: string;
  label: string;
  hint?: string;
  dir: "rtl" | "ltr";
} & Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "name" | "dir">;

const tool =
  "inline-flex min-h-9 min-w-9 items-center justify-center rounded-md px-2 text-sm text-ink hover:bg-brand-light hover:text-brand focus-visible:bg-brand-light";

/** Replaces the range with text, keeping the browser's undo history where it can. */
function replaceRange(ta: HTMLTextAreaElement, start: number, end: number, text: string) {
  ta.focus();
  ta.setSelectionRange(start, end);
  let done = false;
  try {
    done = document.execCommand("insertText", false, text);
  } catch {
    done = false;
  }
  if (!done || ta.value.slice(start, start + text.length) !== text) {
    ta.setRangeText(text, start, end, "end");
    ta.dispatchEvent(new Event("input", { bubbles: true }));
  }
}

type Action = "h2" | "h3" | "bold" | "italic" | "bullet" | "number" | "quote" | "link" | "divider";

const TOOLS: { action: Action; label: string; content: React.ReactNode }[] = [
  { action: "h2", label: "heading", content: <span className="font-bold">H2</span> },
  { action: "h3", label: "subheading", content: <span className="font-semibold">H3</span> },
  { action: "bold", label: "bold", content: <span className="font-bold">B</span> },
  { action: "italic", label: "italic", content: <span className="font-serif italic">I</span> },
  { action: "bullet", label: "bullets", content: <ListIcon /> },
  { action: "number", label: "numbers", content: <NumberIcon /> },
  { action: "quote", label: "note", content: <QuoteIcon /> },
  { action: "link", label: "link", content: <LinkIcon /> },
  { action: "divider", label: "divider", content: <span aria-hidden>―</span> },
];

const LINE_PREFIX = /^(\s*)(#{1,3}\s+|[-*•]\s+|\d{1,4}[.)]\s+|>\s?)/;

/**
 * A plain textarea with a formatting toolbar and a live preview. The toolbar
 * writes light Markdown (see lib/content/rich-text), which learners see rendered.
 */
export function RichTextArea({ name, label, hint, dir, id, rows = 10, ...rest }: Props) {
  const t = useTranslations("Admin.editor");
  const error = useFieldError(name);
  const auto = useId();
  const inputId = id ?? `rt-${name}-${auto}`;
  const ref = useRef<HTMLTextAreaElement>(null);
  const [preview, setPreview] = useState(false);
  const [text, setText] = useState(String(rest.defaultValue ?? ""));

  const sync = () => setText(ref.current?.value ?? "");

  // A form that resets after saving (new lesson) also clears the preview.
  useEffect(() => {
    const form = ref.current?.form;
    if (!form) return;
    const onReset = () =>
      setTimeout(() => {
        setText(ref.current?.value ?? "");
        setPreview(false);
      });
    form.addEventListener("reset", onReset);
    return () => form.removeEventListener("reset", onReset);
  }, []);

  function wrap(marker: string, placeholder: string) {
    const ta = ref.current;
    if (!ta) return;
    const { selectionStart: s, selectionEnd: e, value } = ta;
    const sel = value.slice(s, e);
    const inner = sel || placeholder;
    if (sel && value.slice(s - marker.length, s) === marker && value.slice(e, e + marker.length) === marker) {
      // Already wrapped: remove the markers.
      replaceRange(ta, s - marker.length, e + marker.length, sel);
      ta.setSelectionRange(s - marker.length, e - marker.length);
    } else {
      replaceRange(ta, s, e, `${marker}${inner}${marker}`);
      ta.setSelectionRange(s + marker.length, s + marker.length + inner.length);
    }
    sync();
  }

  /** Applies a prefix to every selected line ("## ", "- ", "1. ", "> "); a second press removes it. */
  function prefixLines(kind: "h2" | "h3" | "bullet" | "number" | "quote") {
    const ta = ref.current;
    if (!ta) return;
    const { selectionStart: s, selectionEnd: e, value } = ta;
    const lineStart = value.lastIndexOf("\n", s - 1) + 1;
    let lineEnd = value.indexOf("\n", e > s && value[e - 1] === "\n" ? e - 1 : e);
    if (lineEnd === -1) lineEnd = value.length;
    const lines = value.slice(lineStart, lineEnd).split("\n");
    const want = (i: number) =>
      kind === "h2"
        ? "## "
        : kind === "h3"
          ? "### "
          : kind === "bullet"
            ? "- "
            : kind === "number"
              ? `${i + 1}. `
              : "> ";
    const has = (line: string) => {
      const m = LINE_PREFIX.exec(line);
      if (!m) return false;
      const p = m[2];
      if (kind === "h2") return p.startsWith("## ") || p === "##";
      if (kind === "h3") return p.startsWith("###");
      if (kind === "bullet") return /^[-*•]/.test(p);
      if (kind === "number") return /^\d/.test(p);
      return p.startsWith(">");
    };
    const content = lines.filter((l) => l.trim());
    const removing = content.length > 0 && content.every(has);
    let n = 0;
    const next = lines
      .map((line) => {
        if (!line.trim()) return line;
        const bare = line.replace(LINE_PREFIX, "$1").trimStart();
        return removing ? bare : `${want(n++)}${bare}`;
      })
      .join("\n");
    replaceRange(ta, lineStart, lineEnd, next);
    ta.setSelectionRange(lineStart, lineStart + next.length);
    sync();
  }

  function link() {
    const ta = ref.current;
    if (!ta) return;
    const { selectionStart: s, selectionEnd: e, value } = ta;
    const label = value.slice(s, e) || t("linkText");
    const insert = `[${label}](https://)`;
    replaceRange(ta, s, e, insert);
    const urlAt = s + label.length + 3;
    ta.setSelectionRange(urlAt, urlAt + "https://".length);
    sync();
  }

  function divider() {
    const ta = ref.current;
    if (!ta) return;
    const { selectionStart: s, selectionEnd: e, value } = ta;
    const before = s === 0 || value.slice(0, s).endsWith("\n\n") ? "" : value[s - 1] === "\n" ? "\n" : "\n\n";
    const insert = `${before}---\n\n`;
    replaceRange(ta, s, e, insert);
    sync();
  }

  function onKeyDown(ev: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (!(ev.ctrlKey || ev.metaKey) || ev.altKey) return;
    const k = ev.key.toLowerCase();
    if (k === "b") {
      ev.preventDefault();
      wrap("**", t("boldText"));
    } else if (k === "i") {
      ev.preventDefault();
      wrap("*", t("italicText"));
    } else if (k === "k") {
      ev.preventDefault();
      link();
    }
  }

  const describedBy =
    [hint && !error ? `${inputId}-hint` : null, error ? `${inputId}-error` : null]
      .filter(Boolean)
      .join(" ") || undefined;

  function run(action: Action) {
    if (
      action === "h2" ||
      action === "h3" ||
      action === "bullet" ||
      action === "number" ||
      action === "quote"
    ) {
      prefixLines(action);
    } else if (action === "bold") wrap("**", t("boldText"));
    else if (action === "italic") wrap("*", t("italicText"));
    else if (action === "link") link();
    else divider();
  }

  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={inputId} className="text-sm font-medium">
        {label}
      </label>
      <div
        className={`overflow-hidden rounded-lg border bg-white focus-within:border-brand-2 ${error ? "border-danger" : "border-line"}`}
      >
        <div
          role="toolbar"
          aria-label={t("toolbar", { field: label })}
          aria-controls={inputId}
          dir={dir}
          className="flex flex-wrap items-center gap-0.5 border-b border-line bg-canvas px-1.5 py-1"
        >
          {TOOLS.map((b) => (
            <button
              key={b.action}
              type="button"
              className={tool}
              title={t(b.label)}
              aria-label={t(b.label)}
              disabled={preview}
              onMouseDown={(ev) => ev.preventDefault()}
              onClick={() => run(b.action)}
            >
              {b.content}
            </button>
          ))}
          <span className="ms-auto" />
          <button
            type="button"
            className={`inline-flex min-h-9 items-center justify-center rounded-md px-3 text-sm font-medium ${preview ? "bg-brand text-white hover:bg-brand-deep" : "text-brand hover:bg-brand-light"}`}
            aria-pressed={preview}
            onClick={() => {
              sync();
              setPreview((p) => !p);
            }}
          >
            {preview ? t("edit") : t("preview")}
          </button>
        </div>
        <textarea
          ref={ref}
          id={inputId}
          name={name}
          rows={rows}
          dir={dir}
          hidden={preview}
          onInput={sync}
          onKeyDown={onKeyDown}
          className="block min-h-11 w-full resize-y border-0 bg-white px-3 py-2 leading-7 text-ink placeholder:text-muted focus:outline-none"
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          {...rest}
        />
        {preview ? (
          <div
            dir={dir}
            className="max-h-[32rem] min-h-40 overflow-y-auto px-4 py-3"
            aria-live="polite"
            aria-label={t("previewLabel")}
          >
            {text.trim() ? <RichText text={text} /> : <p className="text-sm text-muted">{t("empty")}</p>}
          </div>
        ) : null}
      </div>
      {hint && !error ? (
        <p id={`${inputId}-hint`} className="text-xs text-muted">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${inputId}-error`} className="text-sm text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}

function ListIcon() {
  return (
    <svg viewBox="0 0 20 20" className="size-4" fill="currentColor" aria-hidden>
      <circle cx="4" cy="5" r="1.5" />
      <circle cx="4" cy="10" r="1.5" />
      <circle cx="4" cy="15" r="1.5" />
      <rect x="8" y="4.2" width="9" height="1.6" rx=".8" />
      <rect x="8" y="9.2" width="9" height="1.6" rx=".8" />
      <rect x="8" y="14.2" width="9" height="1.6" rx=".8" />
    </svg>
  );
}

function NumberIcon() {
  return (
    <svg viewBox="0 0 20 20" className="size-4" fill="currentColor" aria-hidden>
      <text x="1" y="7.5" fontSize="6.5" fontWeight="700" fontFamily="system-ui">
        1
      </text>
      <text x="1" y="12.5" fontSize="6.5" fontWeight="700" fontFamily="system-ui">
        2
      </text>
      <text x="1" y="17.5" fontSize="6.5" fontWeight="700" fontFamily="system-ui">
        3
      </text>
      <rect x="8" y="4.2" width="9" height="1.6" rx=".8" />
      <rect x="8" y="9.2" width="9" height="1.6" rx=".8" />
      <rect x="8" y="14.2" width="9" height="1.6" rx=".8" />
    </svg>
  );
}

function QuoteIcon() {
  return (
    <svg viewBox="0 0 20 20" className="size-4" fill="currentColor" aria-hidden>
      <rect x="2" y="3" width="2.2" height="14" rx="1" />
      <rect x="7" y="5" width="11" height="1.6" rx=".8" />
      <rect x="7" y="9.2" width="11" height="1.6" rx=".8" />
      <rect x="7" y="13.4" width="7" height="1.6" rx=".8" />
    </svg>
  );
}

function LinkIcon() {
  return (
    <svg
      viewBox="0 0 20 20"
      className="size-4"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      aria-hidden
    >
      <path d="M8.5 11.5a3.5 3.5 0 0 0 5 0l2.5-2.5a3.5 3.5 0 0 0-5-5l-1 1" strokeLinecap="round" />
      <path d="M11.5 8.5a3.5 3.5 0 0 0-5 0L4 11a3.5 3.5 0 0 0 5 5l1-1" strokeLinecap="round" />
    </svg>
  );
}
