"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { CertificateSheet } from "@/components/certificates/certificate-sheet";
import { createClient } from "@/lib/supabase/client";
import { ASSET_BUCKET, useAssetUrls } from "@/lib/certificates/asset-urls";
import {
  assetPaths,
  defaultDesign,
  FONTS,
  mergeDesign,
  SWATCHES,
  type Design,
  type FontName,
  type TextKey,
} from "@/lib/certificates/design";

export type CourseSettings = {
  id: string;
  code: string;
  nameAr: string;
  nameEn: string;
  hours: number | null;
  enabled: boolean;
  autoIssue: boolean;
  requireDomains: boolean;
  showVerification: boolean;
  design: Partial<Design>;
};

type ImageSlot = "logo" | "stamp" | "first" | "second";
/** A new name each time, so a replaced image is never served from a cache. */
function assetPath(course: string, slot: ImageSlot, type: string) {
  return `${course}/${slot}-${Date.now()}.${type.split("/")[1]}`;
}
const field = "min-h-11 w-full rounded-lg border border-line bg-white px-3 font-normal";

/** Rules and design of each course's certificate, with a live preview. */
export function CertificateSettings({ courses, trainers }: { courses: CourseSettings[]; trainers: string[] }) {
  const t = useTranslations("CertificateSettings");
  const locale = useLocale();
  const [all, setAll] = useState(courses);
  const [id, setId] = useState(courses[0]?.id ?? "");
  const [everyCourse, setEveryCourse] = useState(false);
  const [state, setState] = useState<"" | "busy" | "saved" | "failed">("");
  const course = all.find((c) => c.id === id);
  const design = mergeDesign(course?.code ?? "", course?.design);
  const images = useAssetUrls(assetPaths(design));
  if (!course) return null;

  const change = (next: Partial<CourseSettings>) => {
    setState("");
    setAll((list) => list.map((c) => (c.id === id ? { ...c, ...next } : c)));
  };
  const set = (next: Partial<Design>) => change({ design: { ...course.design, ...next } });

  async function upload(slot: ImageSlot, file: File) {
    setState("busy");
    const path = assetPath(id, slot, file.type);
    const { error } = await createClient().storage.from(ASSET_BUCKET).upload(path, file, { contentType: file.type });
    if (error) return setState("failed");
    if (slot === "logo" || slot === "stamp") set({ [slot]: path });
    else set({ [slot]: { ...design[slot], signature: path } });
  }

  async function save() {
    if (!course) return;
    setState("busy");
    const supabase = createClient();
    const rows = [
      {
        course_id: course.id,
        enabled: course.enabled,
        auto_issue: course.autoIssue,
        require_domain_exams: course.requireDomains,
        show_verification: course.showVerification,
        design: course.design,
        updated_at: new Date().toISOString(),
      },
    ];
    // The logo, stamp and first signature are the company's: one save can give them to every course.
    const company = { logo: design.logo, stamp: design.stamp, first: design.first };
    const others = everyCourse
      ? all
          .filter((c) => c.id !== course.id)
          .map((c) => ({
            course_id: c.id,
            enabled: c.enabled,
            auto_issue: c.autoIssue,
            require_domain_exams: c.requireDomains,
            show_verification: c.showVerification,
            design: { ...c.design, ...company },
            updated_at: new Date().toISOString(),
          }))
      : [];
    const { error } = await supabase.from("certificate_designs").upsert([...rows, ...others]);
    if (error) return setState("failed");
    if (everyCourse) setAll((list) => list.map((c) => (c.id === id ? c : { ...c, design: { ...c.design, ...company } })));
    setState("saved");
  }

  const check = (key: "enabled" | "autoIssue" | "requireDomains" | "showVerification") => (
    <label className="flex items-center gap-3 rounded-lg border border-line bg-surface p-3 text-sm">
      <input type="checkbox" checked={course[key]} onChange={(e) => change({ [key]: e.target.checked })} />
      {t(key)}
    </label>
  );
  const color = (key: "outer" | "inner" | "nameColor") => (
    <label className="flex flex-col gap-1 text-sm font-medium">
      {t(key)}
      <span className="flex items-center gap-2">
        <input type="color" value={design[key]} onChange={(e) => set({ [key]: e.target.value })} className="h-11 w-12" />
        <bdi dir="ltr">{design[key]}</bdi>
      </span>
    </label>
  );
  const fontSelect = (key: TextKey) => (
    <select
      aria-label={t("font")}
      value={design.fonts[key] ?? ""}
      onChange={(e) => {
        const fonts = { ...design.fonts, [key]: (e.target.value || undefined) as FontName | undefined };
        set({ fonts });
      }}
      className={`${field} sm:w-40`}
    >
      <option value="">{t("defaultFont")}</option>
      {FONTS.map((f) => (
        <option key={f} value={f}>
          {f === "dmSerif" ? "DM Serif" : f[0].toUpperCase() + f.slice(1)}
        </option>
      ))}
    </select>
  );
  const text = (key: "title" | "intro" | "body" | "courseName") => (
    <div className="flex flex-col gap-1 text-sm font-medium">
      {t(key)}
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          aria-label={t(key)}
          dir="ltr"
          value={(course.design[key] as string | undefined) ?? ""}
          placeholder={key === "courseName" ? course.nameEn : defaultDesign(course.code)[key]}
          onChange={(e) => set({ [key]: e.target.value })}
          className={field}
        />
        {fontSelect(key)}
      </div>
    </div>
  );
  const image = (slot: ImageSlot, label: string, path: string) => (
    <label className="flex flex-col gap-1 text-sm font-medium">
      {label}
      <span className="flex items-center gap-3">
        <input
          type="file"
          accept="image/png,image/jpeg,image/webp"
          onChange={(e) => e.target.files?.[0] && upload(slot, e.target.files[0])}
          className="min-w-0 flex-1 text-sm"
        />
        {/* eslint-disable-next-line @next/next/no-img-element -- a private, signed link */}
        {images[path] ? <img src={images[path]} alt="" className="h-10 w-16 object-contain" /> : null}
      </span>
    </label>
  );
  const signatory = (slot: "first" | "second") => (
    <fieldset className="flex flex-col gap-2 rounded-lg border border-line p-3">
      <legend className="px-1 font-semibold text-brand">{t(slot)}</legend>
      {(["name", "role"] as const).map((k) => (
        <label key={k} className="flex flex-col gap-1 text-sm font-medium">
          {t(k === "name" ? "signatoryName" : "signatoryRole")}
          {k === "name" && slot === "second" ? (
            // The instructor is picked from the platform's trainers; none means the trainee's own.
            <select
              dir="ltr"
              value={course.design.second?.name ?? ""}
              onChange={(e) => set({ second: { ...design.second, ...course.design.second, name: e.target.value } })}
              className={field}
            >
              <option value="">{t("ownTrainer")}</option>
              {[...new Set([...trainers, course.design.second?.name ?? ""])].filter(Boolean).map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          ) : (
            <input
              dir="ltr"
              value={(course.design[slot]?.[k] as string | undefined) ?? ""}
              placeholder={defaultDesign(course.code)[slot][k]}
              onChange={(e) => set({ [slot]: { ...course.design[slot], [k]: e.target.value } })}
              className={field}
            />
          )}
        </label>
      ))}
      {image(slot, t("signature"), design[slot].signature)}
    </fieldset>
  );
  const heading = (key: string) => <h3 className="font-bold text-brand">{t(key)}</h3>;

  return (
    <>
      <label className="flex flex-col gap-1 text-sm font-medium">
        {t("course")}
        <select value={id} onChange={(e) => { setId(e.target.value); setState(""); }} className={field}>
          {all.map((c) => (
            <option key={c.id} value={c.id}>
              {locale === "ar" ? c.nameAr : c.nameEn}
            </option>
          ))}
        </select>
      </label>
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Card className="flex flex-col gap-3">
          {heading("rules")}
          {check("enabled")}
          {check("autoIssue")}
          {check("requireDomains")}
          {check("showVerification")}
          {heading("colors")}
          <div className="flex flex-wrap gap-4">
            {color("outer")}
            {color("inner")}
            {color("nameColor")}
          </div>
          <div className="flex flex-wrap gap-2">
            {SWATCHES.map((c) => (
              <button
                key={c}
                type="button"
                aria-label={`${t("outer")} ${c}`}
                onClick={() => set({ outer: c })}
                className="size-7 rounded-full border border-line"
                style={{ background: c }}
              />
            ))}
          </div>
          {heading("texts")}
          <p className="text-xs text-muted">{t("variables")}</p>
          {text("title")}
          {text("intro")}
          {text("body")}
          {text("courseName")}
          {(["name", "date", "number"] as const).map((key) => (
            <div key={key} className="flex flex-col gap-1 text-sm font-medium">
              {t(`${key}Font`)}
              {fontSelect(key)}
            </div>
          ))}
          {heading("images")}
          {image("logo", t("logo"), design.logo)}
          {image("stamp", t("stamp"), design.stamp)}
          {signatory("first")}
          {signatory("second")}
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={everyCourse} onChange={(e) => setEveryCourse(e.target.checked)} />
            {t("everyCourse")}
          </label>
          <div className="flex flex-wrap items-center gap-3">
            <Button type="button" onClick={save} disabled={state === "busy"}>
              {t("save")}
            </Button>
            <Button type="button" variant="secondary" onClick={() => change({ design: {} })}>
              {t("restore")}
            </Button>
            <span role="status" className={`text-sm ${state === "failed" ? "text-danger" : "text-brand"}`}>
              {state === "saved" ? t("saved") : state === "failed" ? t("failed") : ""}
            </span>
          </div>
        </Card>
        <Card className="flex flex-col gap-3 lg:sticky lg:top-4">
          {heading("preview")}
          <CertificateSheet
            design={design}
            images={images}
            data={{
              holder: "ABDULLAH MOHAMED ALI",
              hours: course.hours,
              courseTitle: course.nameEn,
              issuedAt: new Date().toISOString(),
              number: `DR-${course.code}-000001`,
              trainer: "ENG.Ahmed Aldeib",
              attendance: false,
              verify: course.showVerification ? "Verify: …/en/verify/?code=XXXXXXXXXXXXXXXX" : "",
            }}
          />
        </Card>
      </div>
    </>
  );
}
