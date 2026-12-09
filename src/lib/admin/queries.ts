import { createClient } from "@/lib/supabase/server";
import type { Locale } from "@/i18n/routing";
import { pick } from "@/lib/i18n/pick";

// Admin reads. RLS returns every row only to staff with the matching permission.

/** Options for the course form: catalog categories and PMI certifications. */
export async function courseFormOptions(locale: Locale) {
  const supabase = await createClient();
  const [categories, tracks, courses] = await Promise.all([
    supabase.from("program_categories").select("id, name_ar, name_en").order("sort_order"),
    supabase.from("professional_certifications").select("code, name_ar, name_en").order("sort_order"),
    supabase.from("courses").select("slug"),
  ]);
  return {
    usedSlugs: (courses.data ?? []).map((c) => c.slug),
    categories: (categories.data ?? []).map((c) => ({ value: c.id, label: pick(c, "name", locale) ?? "" })),
    tracks: (tracks.data ?? []).map((c) => ({
      value: c.code,
      label: `${c.code} · ${pick(c, "name", locale)}`,
    })),
  };
}
