import type { Locale } from "@/i18n/routing";
import { getTranslations } from "@/lib/runtime/intl-server";
import { createClient } from "@/lib/supabase/server";
import { AddUserForm } from "@/components/admin/user-forms";
import { getCurrentUser } from "@/lib/auth/dal";
import { UsersTable } from "@/components/admin/users-table";
import { listedType } from "@/lib/admin/user-types";
import { pick } from "@/lib/i18n/pick";
import { isoToLibyaLocal } from "@/lib/validation/enrollment";

/** Reads every page of a list that the database hands out a slice at a time. */
async function all<T>(page: (from: number) => PromiseLike<{ data: T[] | null }>, size: number) {
  const out: T[] = [];
  for (let from = 0; from < 10_000; from += size) {
    const { data } = await page(from);
    out.push(...(data ?? []));
    if ((data?.length ?? 0) < size) break;
  }
  return out;
}

/** The list of users with everything done on it: add, search, filter, sort, edit and export. */
export async function UsersSection({
  locale,
  sp,
  base = "/admin",
}: {
  locale: Locale;
  sp: Record<string, string | string[] | undefined>;
  base?: "/admin" | "/registration";
}) {
  const me = await getCurrentUser();
  // The registration manager sees trainee accounts only and cannot make staff.
  const limited = !me?.roles.includes("admin");
  const [t, supabase] = await Promise.all([getTranslations("Users"), createClient()]);
  const registering = base === "/registration";
  const [users, enrollments, courses, trainers, self, prices, numbers, groups] = await Promise.all([
    all((from) => supabase.rpc("admin_list_users", { p_limit: 200, p_offset: from }), 200),
    all(
      (from) =>
        supabase
          .from("enrollments")
          .select("user_id, trainee_code, reg_no, status, created_at, expires_at, course_groups(course_id, courses(title_ar, title_en))")
          .order("created_at", { ascending: false })
          .order("id")
          .range(from, from + 999),
      1000,
    ),
    supabase.from("courses").select("id, title_ar, title_en").order("sort_order"),
    registering ? supabase.rpc("registration_trainers") : null,
    registering ? supabase.rpc("registration_self_registered") : null,
    registering ? supabase.rpc("registration_course_prices") : null,
    all((from) => supabase.from("profiles").select("id, user_no, member_code, wanted_course_id, wanted_trainer_id").order("user_no").range(from, from + 999), 1000),
    registering ? supabase.rpc("registration_groups") : null,
  ]);
  const own = new Set((self?.data ?? []).map((u) => u.id));
  const now = new Date().toISOString();
  const numberOf = new Map(numbers.map((p) => [p.id, p.user_no]));
  const codeOf = new Map(numbers.map((p) => [p.id, p.member_code ?? ""]));
  const wantedOf = new Map(numbers.map((p) => [p.id, { course: p.wanted_course_id ?? "", trainer: p.wanted_trainer_id ?? "" }]));
  const day = (iso: string) => isoToLibyaLocal(iso).slice(0, 10);
  const mine = new Map<string, typeof enrollments>();
  for (const e of enrollments) mine.set(e.user_id, [...(mine.get(e.user_id) ?? []), e]);
  const courseChoices = (courses.data ?? []).map((c) => ({ value: c.id, label: pick(c, "title", locale) ?? "" }));
  return (
    <>
      <h2 className="text-xl font-bold text-brand">{t("title")}</h2>
      <AddUserForm limited={limited} />
      <UsersTable
        base={base}
        me={me?.id ?? ""}
        limited={limited}
        startSelfOnly={registering && sp.self === "1"}
        courses={courseChoices}
        enrol={
          registering
            ? {
                courses: courseChoices,
                prices: Object.fromEntries(
                  (prices?.data ?? []).map((p) => [
                    p.course_id,
                    { price: p.price === null ? null : Number(p.price), firstPercent: p.first_percent },
                  ]),
                ),
                trainers: (trainers?.data ?? []).map((p) => ({ value: p.id, label: pick(p, "name", locale) ?? "" })),
                groups: (groups?.data ?? []).map((g) => ({ id: g.id, code: g.code, courseId: g.course_id, trainers: g.trainer_ids, free: g.free })),
              }
            : undefined
        }
        rows={users.map((u) => {
          const theirs = mine.get(u.id) ?? [];
          return {
            id: u.id,
            name: pick(u, "full_name", locale) ?? "",
            number: numberOf.get(u.id),
            code: codeOf.get(u.id),
            wanted: wantedOf.get(u.id),
            search: [codeOf.get(u.id), ...theirs.map((e) => e.reg_no ?? e.trainee_code), u.full_name_ar, u.full_name_en, u.email, u.phone].filter(Boolean).join(" "),
            self: own.has(u.id),
            registered: day(u.created_at),
            email: u.email,
            phone: u.phone ?? "",
            type: listedType(u.roles, theirs.map((e) => e.status)),
            alsoTrainer: u.roles.includes("trainer") && listedType(u.roles, []) !== "trainer",
            active: u.is_active,
            courses: theirs.map((e) => ({
              courseId: e.course_groups?.course_id ?? "",
              code: e.reg_no ?? e.trainee_code ?? "",
              course: (e.course_groups?.courses && pick(e.course_groups.courses, "title", locale)) || "—",
              status: e.status === "confirmed" && e.expires_at && e.expires_at < now ? "expired" : e.status,
              date: day(e.created_at),
              until: e.expires_at ? day(e.expires_at) : "",
            })),
          };
        })}
      />
    </>
  );
}
