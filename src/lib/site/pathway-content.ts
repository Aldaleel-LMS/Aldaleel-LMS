import { getLocale } from "@/lib/runtime/intl-server";
import { getPublicSettings } from "@/lib/catalog/queries";
import type { PathwayCode } from "./content";
import { pathwayKey, type PathwayField } from "./pathway-fields";

/**
 * Returns what staff wrote for a pathway field in the visitor's language, or null.
 * No fallback to the other language: the built-in text in the right language is better.
 */
export async function pathwayOverrides() {
  const [locale, settings] = await Promise.all([getLocale(), getPublicSettings()]);
  return (code: PathwayCode, field: PathwayField): string | null => {
    const row = settings.get(pathwayKey(code, field));
    const value = locale === "en" ? row?.value_en : row?.value_ar;
    return value?.trim() ? value.trim() : null;
  };
}

/** One list item per non-empty line. */
export const toLines = (text: string) =>
  text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
