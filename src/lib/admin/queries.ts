import "server-only";
import { createClient } from "@/lib/supabase/server";

// Admin reads. RLS returns every row only to staff with the matching permission.

export async function adminLists() {
  const supabase = await createClient();
  const [programs, categories, tracks] = await Promise.all([
    supabase.from("programs").select("id, title_ar, title_en").order("sort_order").order("title_en"),
    supabase.from("program_categories").select("id, name_ar, name_en").order("sort_order"),
    supabase.from("professional_certifications").select("code, name_en").order("sort_order"),
  ]);
  return { programs: programs.data ?? [], categories: categories.data ?? [], tracks: tracks.data ?? [] };
}
