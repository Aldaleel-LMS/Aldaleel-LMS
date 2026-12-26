import type { Locale } from "@/i18n/routing";
import { getTranslations } from "@/lib/runtime/intl-server";
import { createClient } from "@/lib/supabase/server";
import { AddUserForm } from "@/components/admin/user-forms";
import { getCurrentUser } from "@/lib/auth/dal";
import { UsersTable } from "@/components/admin/users-table";
import { buttonStyles } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { listedType } from "@/lib/admin/user-types";
import { pick } from "@/lib/i18n/pick";
import { Link } from "@/i18n/navigation";
import { isoToLibyaLocal } from "@/lib/validation/enrollment";

/** The list of users with everything done on it: add, search, sort, edit and export. */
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
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 100) : "";
  const [t, tr, supabase] = await Promise.all([getTranslations("Users"), getTranslations("Registration"), createClient()]);
  const registering = base === "/registration";
  const selfOnly = registering && sp.self === "1";
  const [{ data }, courses, trainers, self] = await Promise.all([
    supabase.rpc("admin_list_users", { p_search: q || undefined, p_limit: 200 }),
    registering ? supabase.from("courses").select("id, title_ar, title_en").order("sort_order") : null,
    registering ? supabase.rpc("registration_trainers") : null,
    selfOnly ? supabase.rpc("registration_self_registered") : null,
  ]);
  const own = new Set((self?.data ?? []).map((u) => u.id));
  const rows = (data ?? []).filter((u) => !selfOnly || own.has(u.id));
  // The courses each listed user is registered in.
  const { data: enrollments } = rows.length
    ? await supabase
        .from("enrollments")
        .select("user_id, status, created_at, course_groups(courses(title_ar, title_en))")
        .in(
          "user_id",
          rows.map((u) => u.id),
        )
        .order("created_at", { ascending: false })
    : { data: [] };
  const day = (iso: string) => isoToLibyaLocal(iso).slice(0, 10);
  return (
    <>
      <h2 className="text-xl font-bold text-brand">{t("title")}</h2>
      <AddUserForm limited={limited} />
      <form role="search" className="flex flex-wrap items-end gap-3">
        <label className="flex min-w-64 flex-1 flex-col gap-1 text-sm font-medium">
          {t("search")}
          <input
            name="q"
            defaultValue={q}
            dir="auto"
            className="min-h-11 rounded-lg border border-line bg-white px-3 font-normal"
          />
        </label>
        <button type="submit" className={buttonStyles.secondary}>
          {t("searchButton")}
        </button>
      </form>
      {registering ? (
        <Link href={selfOnly ? "/registration" : "/registration?self=1"} className="self-start text-sm">
          {selfOnly ? tr("allUsers") : tr("selfRegistered")}
        </Link>
      ) : null}
      {rows.length === 0 ? (
        <EmptyState>{t("none")}</EmptyState>
      ) : (
        <>
          <p className="text-sm text-muted">{t("count", { count: selfOnly ? rows.length : rows[0].total })}</p>
          <UsersTable
            base={base}
            enrol={
              registering
                ? {
                    courses: (courses?.data ?? []).map((c) => ({ value: c.id, label: pick(c, "title", locale) ?? "" })),
                    trainers: (trainers?.data ?? []).map((p) => ({ value: p.id, label: pick(p, "name", locale) ?? "" })),
                  }
                : undefined
            }
            rows={rows.map((u) => {
              const mine = (enrollments ?? []).filter((e) => e.user_id === u.id);
              return {
                id: u.id,
                name: pick(u, "full_name", locale) ?? "",
                registered: day(u.created_at),
                email: u.email,
                phone: u.phone ?? "",
                type: listedType(u.roles, mine.map((e) => e.status)),
                active: u.is_active,
                courses: mine.map((e) => ({
                    course:
                      (e.course_groups?.courses && pick(e.course_groups.courses, "title", locale)) ||
                      "—",
                    status: e.status,
                    date: day(e.created_at),
                  })),
              };
            })}
          />
        </>
      )}
    </>
  );
}
