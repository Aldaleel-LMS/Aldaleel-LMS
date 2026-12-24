"use client";

import { useSignedUrl } from "@/components/admin/question-image";

export type PictureArea = { area: number[]; label: string; on: boolean; pick?: () => void; right?: boolean };

/** A question's picture, with clickable (or marked) areas in percent of its size. */
export function ExamPicture({ path, alt, areas = [] }: { path: string; alt: string; areas?: PictureArea[] }) {
  const url = useSignedUrl(path);
  if (!url) return null;
  return (
    // Areas are measured left to right in both languages.
    <div dir="ltr" className="relative max-w-full self-start">
      {/* eslint-disable-next-line @next/next/no-img-element -- a signed, short-lived link */}
      <img src={url} alt={alt} className="block max-h-[32rem] max-w-full rounded-lg border border-line" />
      {areas.map((a) => (
        <button
          key={a.label}
          type="button"
          aria-label={a.label}
          aria-pressed={a.on}
          disabled={!a.pick}
          onClick={a.pick}
          className={`absolute border-2 ${
            a.right ? "border-teal bg-teal/25" : a.on ? "border-brand bg-brand/30" : "border-transparent"
          } ${a.pick ? "cursor-pointer hover:border-brand-2" : ""}`}
          style={{ left: `${a.area[0]}%`, top: `${a.area[1]}%`, width: `${a.area[2]}%`, height: `${a.area[3]}%` }}
        />
      ))}
    </div>
  );
}
