import type { Locale } from "@/i18n/routing";
import { createClient } from "@/lib/supabase/server";
import { pick } from "@/lib/i18n/pick";
import type { GroupOption } from "@/components/registrar/forms";

/** Open groups, the only ones the officer may enroll trainees in, labelled "course · code". */
export async function openGroups(locale: Locale): Promise<GroupOption[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("course_groups")
    .select("id, code, course_id, starts_on, courses(title_ar, title_en)")
    .eq("status", "open")
    .order("starts_on", { ascending: true, nullsFirst: false });
  return (data ?? []).map((g) => ({
    value: g.id,
    courseId: g.course_id,
    label: [g.courses ? pick(g.courses, "title", locale) : null, g.code, g.starts_on]
      .filter(Boolean)
      .join(" · "),
  }));
}

export type Balance = {
  enrollment_id: string;
  amount_due_lyd: number | null;
  paid_lyd: number;
  balance_lyd: number | null;
  payment_status: "unpaid" | "partial" | "paid";
};

/** Fee, paid and balance of each enrollment (RLS limits the rows to what the reader may see). */
export async function balancesFor(ids: string[]): Promise<Map<string, Balance>> {
  if (ids.length === 0) return new Map();
  const supabase = await createClient();
  const { data } = await supabase
    .from("enrollment_balances")
    .select("enrollment_id, amount_due_lyd, paid_lyd, balance_lyd, payment_status")
    .in("enrollment_id", ids);
  return new Map((data ?? []).map((b) => [b.enrollment_id, b as Balance]));
}
