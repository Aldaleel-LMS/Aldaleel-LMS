import { createClient } from "@/lib/supabase/server";

// Admin reads. RLS returns every row only to staff with the matching permission.

/** Options for the course form: the slugs already used (a definition makes one course). */
export async function courseFormOptions() {
  const supabase = await createClient();
  const { data } = await supabase.from("courses").select("slug");
  return { usedSlugs: (data ?? []).map((c) => c.slug) };
}
