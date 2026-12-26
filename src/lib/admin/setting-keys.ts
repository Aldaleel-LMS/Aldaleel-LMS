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

/** What is stored for one setting; an emptied field stores nothing, so the built-in text returns. */
export function settingRow(key: string, form: Record<string, unknown>) {
  const read = (name: string) => {
    const value = form[name];
    return typeof value === "string" && value.trim() ? value.trim() : null;
  };
  const single = isSingle(key);
  return {
    key,
    value_ar: read(single ? key : `${key}:ar`),
    value_en: read(single ? key : `${key}:en`),
    is_public: true,
  };
}
