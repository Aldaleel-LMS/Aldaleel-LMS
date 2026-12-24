import type { Locale } from "@/i18n/routing";
import { pick } from "@/lib/i18n/pick";
import { createClient } from "@/lib/supabase/server";

/** The accounts whose type is trainer, to choose a course's trainer from. */
export async function trainerOptions(locale: Locale) {
  const supabase = await createClient();
  const { data } = await supabase.rpc("admin_list_users", { p_limit: 200 });
  return (data ?? [])
    .filter((u) => u.roles.includes("trainer"))
    .map((u) => ({ value: u.id, label: pick(u, "full_name", locale) ?? u.email }));
}
