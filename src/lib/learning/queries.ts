import { browserCache as cache } from "@/lib/runtime/browser-cache";
import { createClient } from "@/lib/supabase/server";

export const getOutline = cache(async (courseId: string) => {
  const supabase = await createClient();
  const { data } = await supabase.rpc("course_outline", { p_course_id: courseId });
  return data ?? [];
});

/** A lesson with its resources. RLS returns nothing when the reader has no access. */
export async function getLesson(lessonId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("lessons")
    .select(
      "id, module_id, title_ar, title_en, type, body_ar, body_en, video_ref, duration_min, is_free_preview, lesson_resources(id, title_ar, title_en, kind, url, sort_order)",
    )
    .eq("id", lessonId)
    .maybeSingle();
  return data;
}
