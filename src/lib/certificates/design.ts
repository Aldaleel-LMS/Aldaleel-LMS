// How a course's certificate looks. Only what differs from the default is stored.

export const FONTS = ["lora", "syne", "dmSerif", "montserrat"] as const;
export type FontName = (typeof FONTS)[number];
export const TEXT_KEYS = ["title", "intro", "body", "courseName", "name", "date", "number"] as const;
export type TextKey = (typeof TEXT_KEYS)[number];

export type Signatory = { name: string; role: string; signature: string };
export type Design = {
  outer: string;
  inner: string;
  nameColor: string;
  title: string;
  intro: string;
  body: string;
  courseName: string;
  fonts: Partial<Record<TextKey, FontName>>;
  logo: string;
  stamp: string;
  first: Signatory;
  /** An empty name means the trainee's own trainer. */
  second: Signatory;
};

/** The frame follows the colour of the course's logo. */
const COURSE_COLORS: Record<string, string> = {
  PMP: "#3b1d63",
  CAPM: "#0d3b4f",
  RMP: "#4a2c17",
  ACP: "#4a2c17",
  MSP: "#1f6f43",
};
export const SWATCHES = ["#363d94", "#3b1d63", "#0d3b4f", "#0f6e70", "#1f6f43", "#4a2c17", "#c2600f", "#b0122f", "#111827", "#2563eb"];

export function defaultDesign(courseCode: string): Design {
  return {
    outer: COURSE_COLORS[courseCode] ?? "#363d94",
    inner: "#b0122f",
    nameColor: "#b0122f",
    title: "CERTIFICATE OF COMPLETION",
    intro: "THIS IS TO CERTIFY THAT",
    body: "Has earned {hours} contact hours by completing the {course}",
    courseName: "",
    fonts: {},
    logo: "",
    stamp: "",
    first: { name: "ENG.Juma Elallus", role: "General Manager", signature: "" },
    second: { name: "", role: "INSTRUCTOR", signature: "" },
  };
}

/** The stored settings over the default; an empty text keeps the default. */
export function mergeDesign(courseCode: string, stored: unknown): Design {
  const base = defaultDesign(courseCode);
  const own = (stored && typeof stored === "object" ? stored : {}) as Partial<Design>;
  const pickText = <T extends object>(from: T, over: Partial<T> | undefined): T => ({
    ...from,
    ...Object.fromEntries(Object.entries(over ?? {}).filter(([, v]) => v !== "" && v != null)),
  });
  return {
    ...pickText(base, own),
    fonts: { ...own.fonts },
    first: pickText(base.first, own.first),
    second: pickText(base.second, own.second),
  };
}

/** The sentence on the certificate. Without recorded hours the hours phrase is left out. */
export function bodyText(template: string, hours: number | null, course: string): string {
  const text = hours ? template.replace("{hours}", String(Number(hours))) : template.replace(/earned \{hours\} contact hours by completing/i, "completed");
  return text.replace("{course}", course);
}

/** 15th Feb. 2025 */
export function certificateDate(iso: string): string {
  const d = new Date(iso);
  const day = Number(d.toLocaleDateString("en-GB", { day: "numeric", timeZone: "Africa/Tripoli" }));
  const month = d.toLocaleDateString("en-US", { month: "short", timeZone: "Africa/Tripoli" });
  const year = d.toLocaleDateString("en-GB", { year: "numeric", timeZone: "Africa/Tripoli" });
  const tail = day % 100 >= 11 && day % 100 <= 13 ? "th" : (["th", "st", "nd", "rd"][day % 10] ?? "th");
  return `${day}${tail} ${month}. ${year}`;
}

export function assetPaths(d: Design): string[] {
  return [d.logo, d.stamp, d.first.signature, d.second.signature].filter(Boolean);
}
