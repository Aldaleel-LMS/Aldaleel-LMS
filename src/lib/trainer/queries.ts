import { browserCache as cache } from "@/lib/runtime/browser-cache";
import type { CurrentUser } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";

// Reads for the training sections of the admin dashboard. The RPCs check assignment in the database;
// table reads go through RLS (private.can_manage_group).

export type TrainerGroup = {
  group_id: string;
  code: string;
  status: string;
  starts_on: string | null;
  ends_on: string | null;
  course_id: string;
  course_slug: string;
  course_title_ar: string;
  course_title_en: string;
  active_trainees: number;
  sessions_total: number;
  sessions_done: number;
  next_session_at: string | null;
};

/** Admins see every group; trainers see the groups they are assigned to. */
export const myGroups = cache(async (user: CurrentUser): Promise<TrainerGroup[]> => {
  const supabase = await createClient();
  const { data } = await supabase.rpc("trainer_groups", { p_all: user.roles.includes("admin") });
  return data ?? [];
});

export async function findGroup(user: CurrentUser, id: string) {
  return (await myGroups(user)).find((g) => g.group_id === id) ?? null;
}

export type SessionRow = {
  id: string;
  group_id: string;
  starts_at: string;
  ends_at: string;
  title_ar: string | null;
  title_en: string | null;
  location_ar: string | null;
  location_en: string | null;
};

// meeting_url has no column grant; never select * here.
const SESSION_COLUMNS = "id, group_id, starts_at, ends_at, title_ar, title_en, location_ar, location_en";

export async function sessionsFor(groupIds: string[]): Promise<SessionRow[]> {
  if (groupIds.length === 0) return [];
  const supabase = await createClient();
  const { data } = await supabase
    .from("group_sessions")
    .select(SESSION_COLUMNS)
    .in("group_id", groupIds)
    .order("starts_at");
  return data ?? [];
}

export async function getSession(id: string): Promise<SessionRow | null> {
  const supabase = await createClient();
  const { data } = await supabase.from("group_sessions").select(SESSION_COLUMNS).eq("id", id).maybeSingle();
  return data;
}

export async function attendanceFor(sessionIds: string[]) {
  if (sessionIds.length === 0) return [];
  const supabase = await createClient();
  const { data } = await supabase
    .from("attendance")
    .select("session_id, enrollment_id, status, note, recorded_at")
    .in("session_id", sessionIds);
  return data ?? [];
}

export async function roster(groupId: string) {
  const supabase = await createClient();
  const { data } = await supabase.rpc("trainer_group_roster", { p_group_id: groupId });
  return data ?? [];
}

export async function examResults(groupId: string) {
  const supabase = await createClient();
  const { data } = await supabase.rpc("trainer_group_exam_results", { p_group_id: groupId });
  return data ?? [];
}

export async function materialsFor(groupIds: string[]) {
  if (groupIds.length === 0) return [];
  const supabase = await createClient();
  const { data } = await supabase
    .from("group_materials")
    .select("*")
    .in("group_id", groupIds)
    .order("created_at", { ascending: false });
  return data ?? [];
}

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
