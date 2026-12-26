import type { Locale } from "@/i18n/routing";
import { createClient } from "@/lib/supabase/server";
import { userCode } from "@/lib/admin/user-code";
import { pick } from "@/lib/i18n/pick";
import { NO_TRAINER, type Registration } from "./registrations";

export type Trainer = { id: string; name: string; code: string };

/** Every registration and trainer. Read in pages: one request returns at most 1000 rows. */
export async function loadStatistics(locale: Locale) {
  const supabase = await createClient();
  const rows: Registration[] = [];
  const today = new Date().toISOString().slice(0, 10);
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase
      .from("enrollments")
      .select(
        "user_id, trainer_id, status, subscribed_on, created_at, expires_at, reg_no, trainee_code, course_groups(courses(code)), profiles!enrollments_user_id_fkey(full_name_ar, full_name_en, user_no)",
      )
      .order("created_at")
      .range(from, from + 999);
    if (error) throw error;
    for (const e of data) {
      rows.push({
        trainerId: e.trainer_id ?? NO_TRAINER,
        program: e.course_groups?.courses?.code ?? "—",
        status:
          e.status === "confirmed"
            ? e.expires_at && e.expires_at.slice(0, 10) < today ? "expired" : "active"
            : e.status === "completed" ? "completed" : e.status === "cancelled" ? "cancelled" : "pending",
        userId: e.user_id,
        name: (e.profiles && pick(e.profiles, "full_name", locale)) || "—",
        userNo: userCode(e.profiles?.user_no),
        reg: e.reg_no ?? e.trainee_code ?? "",
        date: e.subscribed_on ?? e.created_at.slice(0, 10),
      });
    }
    if (data.length < 1000) break;
  }
  const roles = await supabase.from("user_roles").select("user_id").eq("role_code", "trainer");
  const profiles = await supabase
    .from("profiles")
    .select("id, full_name_ar, full_name_en, trainer_code")
    .in("id", (roles.data ?? []).map((r) => r.user_id));
  const trainers: Trainer[] = (profiles.data ?? []).map((p) => ({
    id: p.id,
    name: pick(p, "full_name", locale) || "—",
    code: p.trainer_code ?? "",
  }));
  return { rows, trainers };
}
