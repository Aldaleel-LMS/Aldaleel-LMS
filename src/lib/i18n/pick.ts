import type { Locale } from "@/i18n/routing";

/**
 * Reads a bilingual column pair (title_ar / title_en) in the visitor's language,
 * falling back to the other language when only one was written.
 */
export function pick<T extends Record<string, unknown>>(
  row: T,
  field: string,
  locale: Locale,
): string | null {
  const own = row[`${field}_${locale}`];
  const other = row[`${field}_${locale === "ar" ? "en" : "ar"}`];
  const value =
    (typeof own === "string" && own.trim() ? own : typeof other === "string" ? other : null) ?? null;
  return value && value.trim() ? value : null;
}

/** True when the shown text comes from the other language (so the UI can mark it). */
export function isFallback<T extends Record<string, unknown>>(
  row: T,
  field: string,
  locale: Locale,
): boolean {
  const own = row[`${field}_${locale}`];
  return !(typeof own === "string" && own.trim());
}
