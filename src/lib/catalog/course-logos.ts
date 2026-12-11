/**
 * The logo shown for each course on the public Courses page.
 *
 * No logo files exist yet, so each course shows a text badge (its short code)
 * in one of the brand colours. When the owner supplies a logo, put the file in
 * public/brand/courses/ and set `file` here: the image replaces the badge.
 */
export type CourseLogo = {
  /** Short code shown on the badge. */
  mark: string;
  /** Badge colours (brand palette). */
  tone: "brand" | "teal" | "gold" | "brand-2" | "deep";
  /** File name under public/brand/courses/, once one exists. */
  file?: string;
};

const LOGOS: Record<string, CourseLogo> = {
  "pmp-preparation": { mark: "PMP", tone: "brand" },
  "pmi-rmp-preparation": { mark: "RMP", tone: "teal" },
  "pmi-acp-preparation": { mark: "ACP", tone: "gold" },
  "capm-preparation": { mark: "CAPM", tone: "brand-2" },
  "microsoft-project": { mark: "MSP", tone: "deep" },
};

/** Logo for a course; a course with no entry gets a badge from its slug's first letters. */
export function courseLogo(slug: string): CourseLogo {
  const known = LOGOS[slug];
  if (known) return known;
  const mark = slug
    .split("-")
    .filter(Boolean)
    .slice(0, 3)
    .map((w) => w[0]!.toUpperCase())
    .join("");
  return { mark: mark || "•", tone: "brand" };
}

/** Public URL of a logo file, honouring the GitHub Pages base path. */
export function courseLogoSrc(logo: CourseLogo): string | null {
  return logo.file ? `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/brand/courses/${logo.file}` : null;
}
