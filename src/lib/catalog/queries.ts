import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";

// Public reads. RLS already limits visitors to published rows; the explicit
// status filters keep staff previews out of public pages too.

export const getCertifications = cache(async () => {
  const supabase = await createClient();
  const { data } = await supabase
    .from("professional_certifications")
    .select("*")
    .eq("is_active", true)
    .order("sort_order");
  return data ?? [];
});

export const getCategories = cache(async () => {
  const supabase = await createClient();
  const { data } = await supabase.from("program_categories").select("*").order("sort_order").order("name_en");
  return data ?? [];
});

export async function searchPrograms(filters: { q?: string; track?: string; category?: string }) {
  const supabase = await createClient();
  let query = supabase
    .from("programs")
    .select(
      "*, program_categories(slug, name_ar, name_en), professional_certifications(code, name_ar, name_en)",
    )
    .eq("status", "published")
    .order("sort_order")
    .order("published_at", { ascending: false });
  if (filters.track) query = query.eq("certification_code", filters.track);
  if (filters.category) query = query.eq("category_id", filters.category);
  if (filters.q) {
    // Escape PostgREST filter syntax characters before using the term in or().
    const term = filters.q
      .replace(/[%_,().*\\]/g, " ")
      .trim()
      .slice(0, 80);
    if (term) query = query.or(`title_ar.ilike.%${term}%,title_en.ilike.%${term}%`);
  }
  const { data } = await query;
  return data ?? [];
}

export const getProgramBySlug = cache(async (slug: string) => {
  const supabase = await createClient();
  const { data } = await supabase
    .from("programs")
    .select(
      "*, program_categories(slug, name_ar, name_en), professional_certifications(code, name_ar, name_en)",
    )
    .eq("slug", slug)
    .eq("status", "published")
    .maybeSingle();
  return data;
});

export async function getProgramCourses(programId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("courses")
    .select("id, slug, title_ar, title_en, description_ar, description_en, duration_hours")
    .eq("program_id", programId)
    .eq("status", "published")
    .order("sort_order");
  return data ?? [];
}

export const getCourseBySlug = cache(async (slug: string) => {
  const supabase = await createClient();
  const { data } = await supabase
    .from("courses")
    .select("*, programs!inner(id, slug, title_ar, title_en, status, certification_code)")
    .eq("slug", slug)
    .eq("status", "published")
    .eq("programs.status", "published")
    .maybeSingle();
  return data;
});

export async function getCourseDetails(courseId: string) {
  const supabase = await createClient();
  const [modes, prices, outline] = await Promise.all([
    supabase.from("course_delivery_options").select("id, mode, notes_ar, notes_en").eq("course_id", courseId),
    supabase
      .from("course_pricing")
      .select("id, amount_lyd, delivery_option_id, valid_to")
      .eq("course_id", courseId)
      .eq("is_published", true)
      .order("amount_lyd"),
    supabase.rpc("course_outline", { p_course_id: courseId }),
  ]);
  return { modes: modes.data ?? [], prices: prices.data ?? [], outline: outline.data ?? [] };
}

export async function getProgramsForTrack(code: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("programs")
    .select("id, slug, title_ar, title_en, summary_ar, summary_en")
    .eq("certification_code", code)
    .eq("status", "published")
    .order("sort_order");
  return data ?? [];
}

export async function listArticles(types: ("article" | "news" | "knowledge")[]) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("articles")
    .select("id, slug, type, title_ar, title_en, excerpt_ar, excerpt_en, published_at")
    .in("type", types)
    .eq("status", "published")
    .lte("published_at", new Date().toISOString())
    .order("published_at", { ascending: false })
    .limit(50);
  return data ?? [];
}

export const getArticle = cache(async (slug: string) => {
  const supabase = await createClient();
  const { data } = await supabase
    .from("articles")
    .select("*")
    .eq("slug", slug)
    .eq("status", "published")
    .lte("published_at", new Date().toISOString())
    .maybeSingle();
  return data;
});

export async function listPublishedCourseOptions() {
  const supabase = await createClient();
  const { data } = await supabase
    .from("courses")
    .select("id, slug, title_ar, title_en, programs!inner(status)")
    .eq("status", "published")
    .eq("programs.status", "published")
    .order("title_en");
  return data ?? [];
}

/** Public site settings (page texts, contact details) by key. */
export const getPublicSettings = cache(async () => {
  const supabase = await createClient();
  const { data } = await supabase
    .from("site_settings")
    .select("key, value_ar, value_en")
    .eq("is_public", true);
  return new Map((data ?? []).map((row) => [row.key, row]));
});

/** Open groups of a public course, with seats left and (when signed in) the visitor's own registration. */
export async function getOpenGroups(courseId: string, userId: string | null) {
  const supabase = await createClient();
  const { data: groups } = await supabase
    .from("course_groups")
    .select(
      "id, code, starts_on, ends_on, capacity, delivery_option_id, location_ar, location_en, group_sessions(id)",
    )
    .eq("course_id", courseId)
    .eq("status", "open")
    .order("starts_on", { ascending: true, nullsFirst: false });
  const list = groups ?? [];
  if (list.length === 0) return [];
  const ids = list.map((g) => g.id);
  const [{ data: seats }, mine] = await Promise.all([
    supabase.rpc("group_seats_left", { p_group_ids: ids }),
    userId
      ? supabase
          .from("enrollments")
          .select("id, group_id")
          .eq("user_id", userId)
          .neq("status", "cancelled")
          .in("group_id", ids)
      : Promise.resolve({ data: [] as { id: string; group_id: string }[] }),
  ]);
  const seatsOf = new Map((seats ?? []).map((s) => [s.group_id, s.seats_left]));
  const mineOf = new Map((mine.data ?? []).map((e) => [e.group_id, e.id]));
  return list.map((g) => ({
    ...g,
    sessionCount: g.group_sessions.length,
    seatsLeft: seatsOf.get(g.id) ?? 0,
    myEnrollmentId: mineOf.get(g.id) ?? null,
  }));
}
