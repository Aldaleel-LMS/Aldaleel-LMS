import type { Locale } from "@/i18n/routing";
import { createClient } from "@/lib/supabase/server";
import { pick } from "@/lib/i18n/pick";
import type { GroupOption } from "@/components/registrar/forms";

/**
 * Every group the officer can see (drafts excluded) with its course, seats and state:
 * open, full or closed. Only open groups can be picked; the others are shown, disabled.
 */
export async function registrarGroups(locale: Locale): Promise<GroupOption[]> {
  const supabase = await createClient();
  const { data } = await supabase.rpc("registrar_groups", {});
  return (data ?? [])
    .filter((g) => g.status !== "cancelled" && g.status !== "completed")
    .map((g) => ({
      value: g.id,
      courseId: g.course_id,
      courseLabel: pick(g, "course_title", locale) ?? g.course_title_ar,
      label: [g.code, g.starts_on].filter(Boolean).join(" · "),
      state: g.state,
      seatsLeft: Math.max(g.capacity - Number(g.taken), 0),
      fee: g.fee_lyd == null ? null : Number(g.fee_lyd),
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
