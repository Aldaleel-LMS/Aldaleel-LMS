"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { dbErrorKey, formToObject, zodToState, type FormState } from "@/lib/forms";
import { ratingSchema } from "@/lib/validation/ratings";

/** A trainee rates (or re-rates) a course. RLS and a trigger check the registration. */
export async function saveRating(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) return { error: "notAllowed" };
  const parsed = ratingSchema.safeParse(formToObject(formData));
  if (!parsed.success) return zodToState(parsed.error);
  const { enrollment_id, rating, comment } = parsed.data;
  const supabase = await createClient();
  const { data: updated, error: updateError } = await supabase
    .from("course_ratings")
    .update({ rating, comment })
    .eq("enrollment_id", enrollment_id)
    .select("id");
  if (updateError) return { error: dbErrorKey(updateError) };
  if (!updated || updated.length === 0) {
    const { error } = await supabase.from("course_ratings").insert({ enrollment_id, rating, comment });
    if (error) return { error: dbErrorKey(error) };
  }
  revalidatePath("/[locale]/learn", "layout");
  return { ok: true };
}
