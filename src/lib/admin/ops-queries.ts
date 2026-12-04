import "server-only";
import type { Locale } from "@/i18n/routing";
import { createClient } from "@/lib/supabase/server";
import { pick } from "@/lib/i18n/pick";

export async function courseOptions(locale: Locale) {
  const supabase = await createClient();
  const { data } = await supabase.from("courses").select("id, title_ar, title_en").order("title_en");
  return (data ?? []).map((c) => ({ value: c.id, label: pick(c, "title", locale) ?? "" }));
}

/** Delivery modes of the given courses, labelled "Course · mode" when several courses are listed. */
export async function modeOptions(courseIds: string[], modeLabel: (mode: string) => string) {
  if (courseIds.length === 0) return [];
  const supabase = await createClient();
  const { data } = await supabase
    .from("course_delivery_options")
    .select("id, mode, course_id")
    .in("course_id", courseIds);
  return (data ?? []).map((m) => ({ value: m.id, label: modeLabel(m.mode) }));
}

export function personName(
  p: { full_name_ar: string | null; full_name_en: string | null } | null | undefined,
  locale: Locale,
) {
  if (!p) return null;
  return (locale === "ar" ? p.full_name_ar || p.full_name_en : p.full_name_en || p.full_name_ar) || null;
}

export async function certificationOptions(locale: Locale) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("professional_certifications")
    .select("code, name_ar, name_en")
    .order("sort_order");
  return (data ?? []).map((c) => ({ value: c.code, label: `${c.code} · ${pick(c, "name", locale) ?? ""}` }));
}

/** Groups of the given course (or all groups), labelled by code. */
export async function groupOptions(courseId?: string) {
  const supabase = await createClient();
  let q = supabase.from("course_groups").select("id, code").order("code");
  if (courseId) q = q.eq("course_id", courseId);
  const { data } = await q;
  return (data ?? []).map((g) => ({ value: g.id, label: g.code }));
}
