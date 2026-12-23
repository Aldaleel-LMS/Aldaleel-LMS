import type { CurrentUser } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";

/** Questions the caller proposed (RLS limits trainers to their own). */
export async function myQuestions(user: CurrentUser) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("question_bank")
    .select("id, stem_ar, stem_en, status, domain, updated_at")
    .eq("created_by", user.id)
    .order("updated_at", { ascending: false });
  return data ?? [];
}
