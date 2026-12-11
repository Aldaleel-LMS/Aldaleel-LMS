import { browserCache as cache } from "@/lib/runtime/browser-cache";
import type { CurrentUser } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";

/**
 * Whether the user may open every lesson of a course: a confirmed or completed
 * registration in one of its groups, teaching one of its groups, or admin.
 * This only shapes the page; RLS enforces the same rule on the lessons table.
 */
export const hasCourseAccess = cache(async (user: CurrentUser | null, courseId: string) => {
  if (!user) return false;
  if (user.roles.includes("admin")) return true;
  const supabase = await createClient();
  const [{ data: enrolled }, { data: teaching }] = await Promise.all([
    supabase
      .from("enrollments")
      .select("id, course_groups!inner(course_id)")
      .eq("user_id", user.id)
      .in("status", ["confirmed", "completed"])
      .eq("course_groups.course_id", courseId)
      .limit(1),
    supabase
      .from("group_trainers")
      .select("group_id, course_groups!inner(course_id)")
      .eq("trainer_id", user.id)
      .eq("course_groups.course_id", courseId)
      .limit(1),
  ]);
  return (enrolled?.length ?? 0) > 0 || (teaching?.length ?? 0) > 0;
});

export const getOutline = cache(async (courseId: string) => {
  const supabase = await createClient();
  const { data } = await supabase.rpc("course_outline", { p_course_id: courseId });
  return data ?? [];
});

/** Lesson ids the user has completed in a course. */
export async function getCompleted(userId: string, lessonIds: string[]) {
  if (lessonIds.length === 0) return new Set<string>();
  const supabase = await createClient();
  const { data } = await supabase
    .from("lesson_progress")
    .select("lesson_id")
    .eq("user_id", userId)
    .in("lesson_id", lessonIds)
    .not("completed_at", "is", null);
  return new Set((data ?? []).map((r) => r.lesson_id));
}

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

/** Visible materials of the trainee's groups in this course (RLS filters to their groups). */
export async function groupMaterials(courseId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("group_materials")
    .select("id, title_ar, title_en, description_ar, description_en, url, course_groups!inner(course_id)")
    .eq("course_groups.course_id", courseId)
    .eq("is_visible", true)
    .order("created_at", { ascending: false });
  return data ?? [];
}

/** The trainee's own attendance marks in this course, newest session first. */
export async function myAttendance(userId: string, courseId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("attendance")
    .select(
      "status, note, group_sessions!inner(starts_at, title_ar, title_en), enrollments!inner(user_id, course_groups!inner(course_id))",
    )
    .eq("enrollments.user_id", userId)
    .eq("enrollments.course_groups.course_id", courseId);
  return (data ?? []).sort(
    (a, b) => Date.parse(b.group_sessions.starts_at) - Date.parse(a.group_sessions.starts_at),
  );
}

/** The signed-in trainee's active or finished registration for a course, with their rating. */
export async function myRatableEnrollment(userId: string, courseId: string) {
  const supabase = await createClient();
  const { data: enrollment } = await supabase
    .from("enrollments")
    .select("id, course_groups!inner(course_id)")
    .eq("user_id", userId)
    .eq("course_groups.course_id", courseId)
    .in("status", ["confirmed", "completed"])
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!enrollment) return null;
  const { data: rating } = await supabase
    .from("course_ratings")
    .select("rating, comment, publish_consent, show_name")
    .eq("enrollment_id", enrollment.id)
    .maybeSingle();
  return { enrollmentId: enrollment.id, rating };
}
