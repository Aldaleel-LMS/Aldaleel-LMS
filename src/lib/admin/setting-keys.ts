import { cleanControl, controlOf } from "@/lib/site/appearance";

/** Every setting of the platform, grouped as the settings screen shows them. */
export const SETTING_GROUPS = {
  look: ["theme.brand", "theme.deep", "theme.accent", "theme.canvas", "theme.font", "theme.heading_font", "theme.text_size", "theme.heading_scale", "platform.help"],
  exam: ["exam.font", "exam.question_size", "exam.answer_size", "exam.letters", "exam.warn_minutes", "exam.numbers", "exam.calculator", "exam.whiteboard"],
  exam_defaults: ["exam.default_count", "exam.default_minutes", "exam.default_pass", "exam.default_attempts"],
  maintenance: ["platform.maintenance", "platform.maintenance_message", "platform.maintenance_until"],
  announcement: ["platform.announcement", "platform.announcement_text"],
  home: ["home.atp", "home.courses", "home.about", "home.interest", "home.steps", "home.includes", "home.free", "home.testimonials", "home.faq"],
  contact: ["contact.email", "contact.phone", "contact.whatsapp", "contact.address"],
  social: ["social.facebook", "social.linkedin", "social.youtube", "social.instagram", "social.x"],
  pages: ["page.about", "page.consulting", "page.corporate", "page.faq", "page.terms", "page.privacy", "page.refund"],
  free: ["page.free_lesson", "page.free_video", "page.free_content", "page.free_quiz", "page.free_samples"],
} as const;

export type SettingGroup = keyof typeof SETTING_GROUPS;
export type SettingKey = (typeof SETTING_GROUPS)[SettingGroup][number];

/** The tabs of the settings screen, with the groups in each. */
export const SETTING_TABS = {
  look: ["look"],
  exams: ["exam", "exam_defaults"],
  maintenance: ["maintenance", "announcement"],
  home: ["home"],
  contact: ["contact", "social"],
  pages: ["pages", "free"],
} as const satisfies Record<string, readonly SettingGroup[]>;
export type SettingTab = keyof typeof SETTING_TABS;

/** The same in both languages: asked once. */
export const isSingle = (key: string) =>
  controlOf(key) !== null ||
  key.startsWith("social.") ||
  ["contact.email", "contact.phone", "contact.whatsapp", "page.free_video", "platform.maintenance_until"].includes(key);

export const isLong = (key: string) =>
  ["contact.address", "platform.maintenance_message", "platform.announcement_text"].includes(key) ||
  (key.startsWith("page.") && key !== "page.free_video");

/** What is wrong with the choices in a form, by setting. */
export function settingErrors(keys: readonly string[], form: Record<string, unknown>) {
  const errors: Record<string, string> = {};
  for (const key of keys) {
    if (!controlOf(key)) continue;
    const clean = cleanControl(key, form[key]);
    if ("error" in clean) errors[key] = clean.error;
  }
  return errors;
}

/**
 * What is stored for one setting. A text is written in the page's language only, so the other
 * language is left as it is. An emptied field stores nothing, and the built-in text returns.
 */
export function settingRow(key: string, form: Record<string, unknown>, locale: "ar" | "en") {
  const raw = form[key];
  let value = typeof raw === "string" && raw.trim() ? raw.trim() : null;
  if (controlOf(key)) {
    const clean = cleanControl(key, raw);
    value = "value" in clean ? clean.value : null;
  }
  const row = { key, is_public: true };
  if (isSingle(key)) return { ...row, value_ar: value, value_en: value };
  return locale === "en" ? { ...row, value_en: value } : { ...row, value_ar: value };
}
