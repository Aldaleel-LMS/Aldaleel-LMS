/** Every setting the public pages read, grouped as the settings screen shows them. */
export const SETTING_GROUPS = {
  contact: ["contact.email", "contact.phone", "contact.whatsapp", "contact.address"],
  social: ["social.facebook", "social.linkedin", "social.youtube", "social.instagram", "social.x"],
  pages: ["page.about", "page.consulting", "page.corporate", "page.faq", "page.terms", "page.privacy", "page.refund"],
  free: ["page.free_lesson", "page.free_video", "page.free_content", "page.free_quiz", "page.free_samples"],
} as const;

export type SettingGroup = keyof typeof SETTING_GROUPS;
export type SettingKey = (typeof SETTING_GROUPS)[SettingGroup][number];

/** The same in both languages: asked once. */
export const isSingle = (key: string) =>
  key.startsWith("social.") || ["contact.email", "contact.phone", "contact.whatsapp", "page.free_video"].includes(key);

export const isLong = (key: string) => key === "contact.address" || (key.startsWith("page.") && key !== "page.free_video");

/**
 * What is stored for one setting. A text is written in the page's language only, so the other
 * language is left as it is. An emptied field stores nothing, and the built-in text returns.
 */
export function settingRow(key: string, form: Record<string, unknown>, locale: "ar" | "en") {
  const raw = form[key];
  const value = typeof raw === "string" && raw.trim() ? raw.trim() : null;
  const row = { key, is_public: true };
  if (isSingle(key)) return { ...row, value_ar: value, value_en: value };
  return locale === "en" ? { ...row, value_en: value } : { ...row, value_ar: value };
}
