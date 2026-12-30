/**
 * The choices the administrator makes under Platform settings, as opposed to texts: colours, fonts,
 * sizes, exam display and switches. Each is stored in site_settings as one short value; anything
 * missing or not allowed falls back to the company's own design.
 */
export type Control =
  | { kind: "color"; def: string; underWhiteText?: boolean }
  | { kind: "choice"; def: string; options: readonly string[] }
  | { kind: "number"; def: number | null; min: number; max: number }
  | { kind: "toggle"; def: boolean };

/** Every font offered, with what it falls back to. */
export const FONTS = {
  plex: 'var(--font-plex-arabic), "Segoe UI", Arial, sans-serif',
  alexandria: "var(--font-alexandria), var(--font-plex-arabic), sans-serif",
  cairo: "var(--font-cairo), var(--font-plex-arabic), sans-serif",
  calibri: "Calibri, Carlito, var(--font-plex-arabic), sans-serif",
  arial: "Arial, var(--font-plex-arabic), sans-serif",
} as const;
const FONT_NAMES = Object.keys(FONTS) as (keyof typeof FONTS)[];

const on = { kind: "toggle", def: true } as const;
const off = { kind: "toggle", def: false } as const;

export const CONTROLS = {
  "theme.brand": { kind: "color", def: "#3c439b", underWhiteText: true },
  "theme.deep": { kind: "color", def: "#06152a", underWhiteText: true },
  "theme.accent": { kind: "color", def: "#d92b2f", underWhiteText: true },
  "theme.canvas": { kind: "color", def: "#f5f8fc" },
  "theme.font": { kind: "choice", def: "plex", options: FONT_NAMES },
  "theme.heading_font": { kind: "choice", def: "alexandria", options: FONT_NAMES },
  "theme.text_size": { kind: "number", def: 14, min: 12, max: 20 },
  "theme.heading_scale": { kind: "number", def: 100, min: 80, max: 140 },
  "platform.help": on,
  "exam.font": { kind: "choice", def: "same", options: ["same", ...FONT_NAMES] },
  "exam.question_size": { kind: "number", def: 16, min: 12, max: 28 },
  "exam.answer_size": { kind: "number", def: 14, min: 12, max: 24 },
  "exam.letters": { kind: "choice", def: "latin", options: ["latin", "arabic", "numbers", "none"] },
  "exam.numbers": on,
  "exam.calculator": on,
  "exam.whiteboard": on,
  "exam.warn_minutes": { kind: "number", def: 5, min: 1, max: 60 },
  "exam.default_count": { kind: "number", def: null, min: 1, max: 500 },
  "exam.default_minutes": { kind: "number", def: null, min: 1, max: 600 },
  "exam.default_pass": { kind: "number", def: 70, min: 0, max: 100 },
  "exam.default_attempts": { kind: "number", def: null, min: 1, max: 100 },
  "platform.maintenance": off,
  "platform.announcement": off,
  "home.atp": on,
  "home.courses": on,
  "home.about": on,
  "home.interest": on,
  "home.steps": on,
  "home.includes": on,
  "home.free": on,
  "home.testimonials": on,
  "home.faq": on,
} as const satisfies Record<string, Control>;

export type ControlKey = keyof typeof CONTROLS;
export const controlOf = (key: string): Control | null => (CONTROLS as Record<string, Control>)[key] ?? null;

/** How readable white text is on a colour (WCAG contrast ratio). */
export function contrastWithWhite(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 1.05 / (0.2126 * r! + 0.7152 * g! + 0.0722 * b! + 0.05);
}

/** The value to keep: null for the default, or the reason it is refused. */
export function cleanControl(key: string, raw: unknown): { value: string | null } | { error: "invalid" | "number" | "lowContrast" } {
  const c = controlOf(key);
  const v = typeof raw === "string" ? raw.trim() : "";
  if (!c) return { error: "invalid" };
  // An unticked box is not sent at all.
  if (c.kind === "toggle") return { value: (v === "on") === c.def ? null : v === "on" ? "on" : "off" };
  if (!v) return { value: null };
  if (c.kind === "color") {
    const hex = v.toLowerCase();
    if (!/^#[0-9a-f]{6}$/.test(hex)) return { error: "invalid" };
    if (c.underWhiteText && contrastWithWhite(hex) < 4.5) return { error: "lowContrast" };
    return { value: hex === c.def ? null : hex };
  }
  if (c.kind === "choice") return c.options.includes(v) ? { value: v === c.def ? null : v } : { error: "invalid" };
  const n = Number(v);
  if (!Number.isInteger(n) || n < c.min || n > c.max) return { error: "number" };
  return { value: n === c.def ? null : String(n) };
}

/** The value in force: what is stored, if it is still allowed, or the default. */
export function controlValue(key: ControlKey, stored: string | null | undefined): string {
  const c = controlOf(key)!;
  const def = c.kind === "toggle" ? (c.def ? "on" : "off") : c.def === null ? "" : String(c.def);
  if (!stored) return def;
  const clean = cleanControl(key, stored);
  return "value" in clean ? (clean.value ?? def) : def;
}

const SIZES = [
  ["--text-xs", 14, false],
  ["--text-sm", 14, false],
  ["--text-base", 14, false],
  ["--text-lg", 16, true],
  ["--text-xl", 18, true],
  ["--text-2xl", 20, true],
  ["--text-3xl", 24, true],
  ["--text-4xl", 28, true],
] as const;

const VARS = [
  "--color-brand", "--color-brand-2", "--color-brand-light", "--color-brand-deep", "--color-accent", "--color-canvas",
  "--font-sans", "--font-latin", "--font-heading", ...SIZES.map(([name]) => name),
  "--exam-font", "--exam-question-size", "--exam-answer-size",
] as const;

/** Every style variable the settings can change: its value, or null to leave the design as it is. */
export function lookVars(stored: (key: ControlKey) => string | null | undefined): Record<string, string | null> {
  const out: Record<string, string | null> = Object.fromEntries(VARS.map((v) => [v, null]));
  const changed = (key: ControlKey) => {
    const v = controlValue(key, stored(key));
    return v === controlValue(key, null) ? null : v;
  };
  const brand = changed("theme.brand");
  if (brand) {
    out["--color-brand"] = brand;
    out["--color-brand-2"] = `color-mix(in srgb, ${brand} 92%, white)`;
    out["--color-brand-light"] = `color-mix(in srgb, ${brand} 10%, white)`;
  }
  out["--color-brand-deep"] = changed("theme.deep");
  out["--color-accent"] = changed("theme.accent");
  out["--color-canvas"] = changed("theme.canvas");
  const font = (key: ControlKey) => {
    const name = changed(key);
    return name && name in FONTS ? FONTS[name as keyof typeof FONTS] : null;
  };
  out["--font-sans"] = out["--font-latin"] = font("theme.font");
  out["--font-heading"] = font("theme.heading_font");
  const size = Number(controlValue("theme.text_size", stored("theme.text_size")));
  const scale = Number(controlValue("theme.heading_scale", stored("theme.heading_scale")));
  if (size !== 14 || scale !== 100) {
    for (const [name, base, heading] of SIZES) {
      out[name] = `${Math.round(base * (size / 14) * (heading ? scale / 100 : 1) * 10) / 10}pt`;
    }
  }
  out["--exam-font"] = font("exam.font");
  for (const [key, name] of [["exam.question_size", "--exam-question-size"], ["exam.answer_size", "--exam-answer-size"]] as const) {
    const v = changed(key);
    out[name] = v ? `${v}pt` : null;
  }
  return out;
}

/** What stands before the answer number `i` (from 0) in an exam, or nothing. */
export function answerMark(style: string, i: number): string {
  if (style === "none") return "";
  if (style === "numbers") return `${i + 1}.`;
  if (style === "arabic") return `${"أبجدهوزحطي"[i] ?? i + 1}.`;
  return `${String.fromCharCode(65 + i)}.`;
}
