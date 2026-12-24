import type { Locale } from "@/i18n/routing";
import { createClient } from "@/lib/supabase/server";
import { pick } from "@/lib/i18n/pick";

export async function courseOptions(locale: Locale) {
  const supabase = await createClient();
  const { data } = await supabase.from("courses").select("id, title_ar, title_en").order("title_en");
  return (data ?? []).map((c) => ({ value: c.id, label: pick(c, "title", locale) ?? "" }));
}

export function personName(
  p: { full_name_ar: string | null; full_name_en: string | null } | null | undefined,
  locale: Locale,
) {
  if (!p) return null;
  return (locale === "ar" ? p.full_name_ar || p.full_name_en : p.full_name_en || p.full_name_ar) || null;
}
