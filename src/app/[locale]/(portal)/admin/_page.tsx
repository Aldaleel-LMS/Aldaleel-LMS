import type { PageProps } from "@/lib/runtime/types";
import type { Metadata } from "next";
import type { Locale } from "@/i18n/routing";
import { getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { createClient } from "@/lib/supabase/server";
import { AddUserForm } from "@/components/admin/user-forms";
import { UsersTable } from "@/components/admin/users-table";
import { buttonStyles } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { listedType } from "@/lib/admin/user-types";
import { pick } from "@/lib/i18n/pick";
import { isoToLibyaLocal } from "@/lib/validation/enrollment";

export async function generateMetadata({ params }: PageProps<"/[locale]/admin">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Portal" });
  return { title: t("admin") };
}

/** The dashboard opens on the list of users. */
export default async function AdminPage({ params, searchParams }: PageProps<"/[locale]/admin">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 100) : "";
  const [t, tp, supabase] = await Promise.all([
    getTranslations("Users"),
    getTranslations("Portal"),
    createClient(),
  ]);
  const { data } = await supabase.rpc("admin_list_users", { p_search: q || undefined, p_limit: 200 });
  const rows = data ?? [];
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
      <h1 className="sr-only">{tp("admin")}</h1>
      <h2 className="text-xl font-bold text-brand">{t("title")}</h2>
      <AddUserForm />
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
      {rows.length === 0 ? (
        <EmptyState>{t("none")}</EmptyState>
      ) : (
        <>
          <p className="text-sm text-muted">{t("count", { count: rows[0].total })}</p>
          <UsersTable
            rows={rows.map((u) => {
              const mine = (enrollments ?? []).filter((e) => e.user_id === u.id);
              return {
                id: u.id,
                name: pick(u, "full_name", locale as Locale) ?? "",
                registered: day(u.created_at),
                email: u.email,
                phone: u.phone ?? "",
                type: listedType(u.roles, mine.map((e) => e.status)),
                active: u.is_active,
                courses: mine.map((e) => ({
                    course:
                      (e.course_groups?.courses && pick(e.course_groups.courses, "title", locale as Locale)) ||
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
