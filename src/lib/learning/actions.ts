"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { formToObject } from "@/lib/forms";
import { uuid } from "@/lib/validation/common";

/**
 * Marks a lesson complete (or not) for the signed-in user. RLS refuses the write
 * unless the user has access to the lesson's course.
 */
export async function setLessonComplete(formData: FormData): Promise<void> {
  const raw = formToObject(formData);
  const lessonId = uuid.safeParse(raw.lesson_id);
  const user = await getCurrentUser();
  if (!lessonId.success || !user) return;
  const completedAt = raw.done === "1" ? new Date().toISOString() : null;
  const supabase = await createClient();
  // Update first; insert when there is no row yet. (An upsert would also try to
  // update the key columns, which the role may not write.)
  const { data: updated } = await supabase
    .from("lesson_progress")
    .update({ completed_at: completedAt })
    .eq("user_id", user.id)
    .eq("lesson_id", lessonId.data)
    .select("lesson_id");
  if (!updated || updated.length === 0) {
    const { error } = await supabase
      .from("lesson_progress")
      .insert({ user_id: user.id, lesson_id: lessonId.data, completed_at: completedAt });
    if (error?.code === "23505") {
      await supabase
        .from("lesson_progress")
        .update({ completed_at: completedAt })
        .eq("user_id", user.id)
        .eq("lesson_id", lessonId.data);
    }
  }
  revalidatePath("/[locale]/learn", "layout");
}
