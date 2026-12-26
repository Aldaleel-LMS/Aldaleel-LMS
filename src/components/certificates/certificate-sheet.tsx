"use client";

import { DM_Serif_Display, Lora, Montserrat, Syne } from "next/font/google";
import { bodyText, certificateDate, type Design, type FontName, type TextKey } from "@/lib/certificates/design";

const lora = Lora({ subsets: ["latin"] });
const syne = Syne({ subsets: ["latin"] });
const dmSerif = DM_Serif_Display({ subsets: ["latin"], weight: "400" });
const montserrat = Montserrat({ subsets: ["latin"] });
const FAMILY: Record<FontName, string> = {
  lora: lora.style.fontFamily,
  syne: syne.style.fontFamily,
  dmSerif: dmSerif.style.fontFamily,
  montserrat: montserrat.style.fontFamily,
};
const DEFAULT_FONT: Record<TextKey, FontName> = {
  title: "dmSerif",
  intro: "lora",
  body: "lora",
  courseName: "lora",
  name: "syne",
  date: "lora",
  number: "lora",
};

export type SheetData = {
  holder: string;
  hours: number | null;
  courseTitle: string;
  issuedAt: string;
  number: string;
  trainer: string;
  attendance: boolean;
  /** Where the certificate can be checked; empty hides the line. */
  verify: string;
};

/** The company's certificate, A4 landscape. Every size follows the sheet's width. */
export function CertificateSheet({
  design,
  data,
  images,
}: {
  design: Design;
  data: SheetData;
  /** Signed links by stored path. */
  images: Record<string, string>;
}) {
  const font = (key: TextKey) => ({ fontFamily: FAMILY[design.fonts[key] ?? DEFAULT_FONT[key]] });
  const logo = images[design.logo] ?? `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/brand/logo-mark.png`;
  const title = data.attendance ? design.title.replace(/COMPLETION/i, "ATTENDANCE") : design.title;
  const signatory = (name: string, role: string, path: string) => (
    <div className="flex w-[26cqw] flex-col items-center">
      {/* eslint-disable-next-line @next/next/no-img-element -- a private, signed link */}
      {images[path] ? <img src={images[path]} alt="" className="h-[6.5cqw] object-contain" /> : <div className="h-[6.5cqw]" />}
      <span className="text-[1.9cqw]" style={font("body")}>{name}</span>
      <span className="text-[1.8cqw] font-bold uppercase tracking-wide" style={{ ...font("intro"), color: "#4a2c17" }}>{role}</span>
    </div>
  );
  return (
    <div className="w-full [container-type:inline-size]">
      <div
        dir="ltr"
        lang="en"
        className="aspect-[297/210] w-full overflow-hidden p-[3.2cqw] [print-color-adjust:exact] [-webkit-print-color-adjust:exact]"
        style={{ background: design.outer }}
      >
        <div
          className="relative flex h-full flex-col items-center border-solid bg-white px-[4cqw] pt-[3.6cqw] pb-[2.4cqw] text-center text-[#111827]"
          style={{ borderColor: design.inner, borderWidth: "0.5cqw" }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- local mark or a private, signed link */}
          <img src={logo} alt="Al Daleel" className="absolute top-[3cqw] left-[3.5cqw] w-[13cqw] object-contain" />
          <h2 className="max-w-[36cqw] text-[4.6cqw] leading-[1.15] uppercase" style={{ ...font("title"), color: "#0b2447" }}>{title}</h2>
          <p className="mt-[2.6cqw] text-[2cqw] font-bold tracking-[0.2cqw] uppercase" style={font("intro")}>{design.intro}</p>
          <p className="mt-[2.4cqw] text-[3.6cqw] leading-tight font-bold uppercase" style={{ ...font("name"), color: design.nameColor }}>{data.holder}</p>
          <div className="mt-[1.4cqw] h-px w-[65cqw] bg-[#8ea4d8]" />
          <p className="mt-[1.4cqw] max-w-[62cqw] text-[2.4cqw] leading-snug font-semibold italic" style={font("body")}>
            {bodyText(design.body, data.hours, design.courseName || data.courseTitle)}
          </p>
          <p className="mt-[1.8cqw] text-[1.7cqw] font-bold" style={{ ...font("date"), color: "#363d94" }}>
            On<br />{certificateDate(data.issuedAt)}
          </p>
          <p className="mt-[0.8cqw] text-[1.7cqw]" style={{ ...font("number"), color: "#b0122f" }}>Certificate No. {data.number}</p>
          <div className="mt-auto flex w-full items-end justify-between">
            {signatory(design.first.name, design.first.role, design.first.signature)}
            {/* eslint-disable-next-line @next/next/no-img-element -- a private, signed link */}
            {images[design.stamp] ? <img src={images[design.stamp]} alt="" className="size-[11.5cqw] object-contain" /> : <span />}
            {signatory(design.second.name || data.trainer, design.second.role, design.second.signature)}
          </div>
          {data.verify ? <p className="absolute inset-x-0 bottom-[0.5cqw] text-[1.1cqw] text-[#4b5563]">{data.verify}</p> : null}
        </div>
      </div>
    </div>
  );
}
