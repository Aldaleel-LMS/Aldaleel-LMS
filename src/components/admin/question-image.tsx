"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { createClient } from "@/lib/supabase/server";

export const QUESTION_IMAGE_BUCKET = "question-images";
const MAX_BYTES = 2 * 1024 * 1024;
const EXTENSIONS: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" };

/** A short-lived link to a picture in the private bucket. */
export function useSignedUrl(path: string | null): string | null {
  const [signed, setSigned] = useState<{ path: string; url: string } | null>(null);
  useEffect(() => {
    let live = true;
    if (path) {
      void (async () => {
        const supabase = await createClient();
        const { data } = await supabase.storage.from(QUESTION_IMAGE_BUCKET).createSignedUrl(path, 3600);
        if (live && data) setSigned({ path, url: data.signedUrl });
      })();
    }
    return () => {
      live = false;
    };
  }, [path]);
  return path && signed?.path === path ? signed.url : null;
}

export function QuestionImage({ path, alt }: { path: string | null; alt: string }) {
  const url = useSignedUrl(path);
  // eslint-disable-next-line @next/next/no-img-element -- a signed, short-lived link: nothing to optimise
  return url ? <img src={url} alt={alt} className="max-h-96 max-w-full self-start rounded-lg border border-line" /> : null;
}

/** Uploads at once; the form stores the file's name when it is saved. */
export function ImageField({
  name,
  label,
  defaultPath,
  readOnly,
  onChange,
}: {
  name: string;
  label: string;
  defaultPath?: string | null;
  readOnly?: boolean;
  onChange?: (path: string) => void;
}) {
  const t = useTranslations("Exams.image");
  const [path, setPath] = useState(defaultPath ?? "");
  const [state, setState] = useState<"" | "busy" | "failed" | "badFile">("");

  async function upload(file: File) {
    const ext = EXTENSIONS[file.type];
    if (!ext || file.size > MAX_BYTES) return setState("badFile");
    setState("busy");
    const supabase = await createClient();
    const next = `${crypto.randomUUID()}.${ext}`;
    const { error } = await supabase.storage.from(QUESTION_IMAGE_BUCKET).upload(next, file);
    if (error) return setState("failed");
    setPath(next);
    onChange?.(next);
    setState("");
  }

  return (
    <div className="flex flex-col gap-2">
      <input type="hidden" name={name} value={path} readOnly />
      {readOnly ? (
        path ? <span className="text-sm font-medium">{label}</span> : null
      ) : (
        <label className="flex flex-col gap-1 text-sm font-medium">
          {label}
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            disabled={state === "busy"}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void upload(file);
              e.target.value = "";
            }}
          />
          <span className="font-normal text-muted">{t("hint")}</span>
        </label>
      )}
      {state ? <Alert tone={state === "busy" ? "info" : "error"}>{t(state)}</Alert> : null}
      <QuestionImage path={path || null} alt={label} />
      {path && !readOnly ? (
        <Button variant="ghost" className="min-h-9 self-start px-3 text-sm" onClick={() => {
            setPath("");
            onChange?.("");
          }}
        >
          {t("remove")}
        </Button>
      ) : null}
    </div>
  );
}

type Area = { x: number; y: number; w: number; h: number };

/** The picture with its areas; dragging on it draws a new one. Values are percentages. */
export function AreaPicker({
  path,
  areas,
  alt,
  draw = false,
  onDrawn,
}: {
  path: string;
  areas: { area: number[]; correct: boolean; label: string }[];
  alt: string;
  /** Adds a hidden "area" input holding the rectangle just drawn. */
  draw?: boolean;
  /** Takes each finished rectangle instead of the hidden input. */
  onDrawn?: (area: number[]) => void;
}) {
  const url = useSignedUrl(path);
  const [start, setStart] = useState<{ x: number; y: number } | null>(null);
  const [drawn, setDrawn] = useState<Area | null>(null);

  const at = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const clamp = (n: number) => Math.round(Math.min(100, Math.max(0, n)) * 10) / 10;
    return { x: clamp(((e.clientX - r.left) / r.width) * 100), y: clamp(((e.clientY - r.top) / r.height) * 100) };
  };
  const box = (a: Area) => ({ left: `${a.x}%`, top: `${a.y}%`, width: `${a.w}%`, height: `${a.h}%` });
  if (!url) return null;
  return (
    <>
      {/* The picture is measured left to right in both languages. */}
      <div
        dir="ltr"
        className={`relative self-start ${draw ? "cursor-crosshair touch-none select-none" : ""}`}
        onPointerDown={
          draw
            ? (e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                setStart(at(e));
                setDrawn(null);
              }
            : undefined
        }
        onPointerMove={
          draw && start
            ? (e) => {
                const p = at(e);
                setDrawn({
                  x: Math.min(start.x, p.x),
                  y: Math.min(start.y, p.y),
                  w: Math.abs(p.x - start.x),
                  h: Math.abs(p.y - start.y),
                });
              }
            : undefined
        }
        onPointerUp={
          draw
            ? () => {
                setStart(null);
                if (onDrawn && drawn && drawn.w > 0 && drawn.h > 0) {
                  onDrawn([drawn.x, drawn.y, drawn.w, drawn.h]);
                  setDrawn(null);
                }
              }
            : undefined
        }
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- a signed, short-lived link */}
        <img src={url} alt={alt} draggable={false} className="block max-h-[32rem] max-w-full" />
        {areas.map((a) => (
          <span
            key={a.label + a.area.join()}
            className={`pointer-events-none absolute border-2 text-xs font-bold ${
              a.correct ? "border-teal bg-teal/20" : "border-danger bg-danger/10"
            }`}
            style={box({ x: a.area[0], y: a.area[1], w: a.area[2], h: a.area[3] })}
          >
            {a.label}
          </span>
        ))}
        {drawn ? (
          <span className="pointer-events-none absolute border-2 border-dashed border-brand bg-brand/20" style={box(drawn)} />
        ) : null}
      </div>
      {draw && !onDrawn ? (
        <input
          type="hidden"
          name="area"
          value={drawn && drawn.w > 0 && drawn.h > 0 ? [drawn.x, drawn.y, drawn.w, drawn.h].join() : ""}
          readOnly
        />
      ) : null}
    </>
  );
}
