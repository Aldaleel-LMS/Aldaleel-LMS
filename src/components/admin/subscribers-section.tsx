import type { Locale } from "@/i18n/routing";
import { getTranslations } from "@/lib/runtime/intl-server";
import { createClient } from "@/lib/supabase/server";
import { SubscribersTable } from "@/components/admin/subscribers-table";
import { pick } from "@/lib/i18n/pick";
import { isoToLibyaLocal } from "@/lib/validation/enrollment";

/** Everyone subscribed to a course, with the button that subscribes one more. */
export async function SubscribersSection({
  locale,
  sp,
}: {
  locale: Locale;
  sp: Record<string, string | string[] | undefined>;
}) {
  const [t, supabase] = await Promise.all([getTranslations("Subscribers"), createClient()]);
  const users = async () => {
    const out = [];
    for (let from = 0; from < 10_000; from += 200) {
      const { data } = await supabase.rpc("admin_list_users", { p_limit: 200, p_offset: from });
      out.push(...(data ?? []));
      if ((data?.length ?? 0) < 200) break;
    }
    return out;
  };
  const [list, accounts, courses, trainers, prices, groups] = await Promise.all([
    supabase.rpc("subscriptions_list"),
    users(),
    supabase.from("courses").select("id, title_ar, title_en").order("sort_order"),
    supabase.rpc("registration_trainers"),
    supabase.rpc("registration_course_prices"),
    supabase.rpc("registration_groups"),
  ]);
  const now = new Date().toISOString();
  const day = (iso: string) => isoToLibyaLocal(iso).slice(0, 10);
  return (
    <>
      <h2 className="text-xl font-bold text-brand">{t("title")}</h2>
      <SubscribersTable
        startUser={typeof sp.user === "string" ? sp.user : ""}
        // Only trainee accounts can be subscribed.
        trainees={accounts
          .filter((u) => u.is_active && u.roles.length > 0 && u.roles.every((r) => r === "student"))
          .map((u) => ({ value: u.id, label: `${pick(u, "full_name", locale) || u.email} (${u.email})` }))}
        courses={(courses.data ?? []).map((c) => ({ value: c.id, label: pick(c, "title", locale) ?? "" }))}
        trainers={(trainers.data ?? []).map((p) => ({ value: p.id, label: pick(p, "name", locale) ?? "" }))}
        prices={Object.fromEntries(
          (prices.data ?? []).map((p) => [
            p.course_id,
            { price: p.price === null ? null : Number(p.price), firstPercent: p.first_percent },
          ]),
        )}
        groups={(groups.data ?? []).map((g) => ({ id: g.id, code: g.code, courseId: g.course_id, trainers: g.trainer_ids, free: g.free }))}
        rows={(list.data ?? []).map((s) => ({
          id: s.id,
          code: s.code ?? "",
          name: pick(s, "trainee", locale) ?? "",
          courseId: s.course_id,
          course: pick(s, "course", locale) ?? "",
          trainerId: s.trainer_id ?? "",
          trainer: (s.trainer_id && pick(s, "trainer", locale)) || "—",
          date: s.subscribed_on,
          until: s.expires_at ? day(s.expires_at) : "",
          months: s.months,
          status: s.status === "confirmed" && s.expires_at && s.expires_at < now ? "expired" : s.status,
          deletable: s.deletable,
        }))}
      />
    </>
  );
}
