import type { PageProps } from "@/lib/runtime/types";
import type { Metadata } from "next";
import type { Locale } from "@/i18n/routing";
import { getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { Link } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/server";
import { AddUserForm } from "@/components/admin/user-forms";
import { buttonStyles } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { userType } from "@/lib/admin/user-types";
import { pick } from "@/lib/i18n/pick";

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
  const [t, tp, supabase] = await Promise.all([getTranslations("Users"), getTranslations("Portal"), createClient()]);
  const { data } = await supabase.rpc("admin_list_users", { p_search: q || undefined, p_limit: 200 });
  const rows = data ?? [];
  return (
    <>
      <h1 className="sr-only">{tp("admin")}</h1>
      <h2 className="text-xl font-bold text-brand">{t("title")}</h2>
      <AddUserForm />
      <form role="search" className="flex flex-wrap items-end gap-3">
        <label className="flex min-w-64 flex-1 flex-col gap-1 text-sm font-medium">
          {t("search")}
          <input name="q" defaultValue={q} dir="auto" className="min-h-11 rounded-lg border border-line bg-white px-3 font-normal" />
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
          <ul className="flex flex-col gap-2">
            {rows.map((u) => (
              <li key={u.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-white p-4">
                <div className="flex flex-col">
                  <span className="font-semibold text-brand">
                    {pick(u, "full_name", locale as Locale) ?? "—"}
                    {u.is_active ? null : <span className="ms-2 text-xs font-medium text-danger">{t("inactive")}</span>}
                  </span>
                  <span className="text-sm text-muted" dir="ltr">
                    {[u.email, u.phone].filter(Boolean).join(" · ")}
                  </span>
                  <span className="text-xs text-muted">{t(`type.${userType(u.roles)}`)}</span>
                </div>
                <Link href={`/admin/users/edit?id=${u.id}`} className={buttonStyles.secondary}>
                  {t("edit")}
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}
