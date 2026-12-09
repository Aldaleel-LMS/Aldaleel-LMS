import type { PageProps } from "@/lib/runtime/types";
import type { Locale } from "@/i18n/routing";
import { getFormatter, getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth/dal";
import { personName } from "@/lib/admin/ops-queries";
import { ROLES } from "@/lib/validation/enrollment";
import { AdminHeader } from "@/components/admin/ui";
import { UserActiveToggle, UserRoleToggle } from "@/components/admin/operations-forms";
import { AddUserForm, SetupLinkButton } from "@/components/admin/user-forms";
import { EmptyState } from "@/components/ui/empty-state";
import { buttonStyles } from "@/components/ui/button";

export default async function AdminUsersPage({ params, searchParams }: PageProps<"/[locale]/admin/users">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const l = locale as Locale;
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 100) : "";
  const [o, format, supabase, me] = await Promise.all([
    getTranslations("Ops"),
    getFormatter(),
    createClient(),
    getCurrentUser(),
  ]);
  const { data } = await supabase.rpc("admin_list_users", { p_search: q || undefined, p_limit: 100 });
  const rows = data ?? [];
  return (
    <>
      <AdminHeader title={o("usersTitle")} />
      <p className="text-sm text-muted">{o("usersIntro")}</p>
      <AddUserForm />
      <form role="search" className="flex flex-wrap items-end gap-3">
        <label className="flex min-w-64 flex-1 flex-col gap-1 text-sm font-medium">
          {o("search")}
          <input
            name="q"
            defaultValue={q}
            className="min-h-11 rounded-lg border border-line bg-white px-3 font-normal"
            dir="auto"
          />
        </label>
        <button type="submit" className={buttonStyles.secondary}>
          {o("searchButton")}
        </button>
      </form>
      {rows.length > 0 ? (
        <p className="text-sm text-muted">{o("showing", { count: rows[0].total })}</p>
      ) : null}
      {rows.length === 0 ? (
        <EmptyState>{o("noUsers")}</EmptyState>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-line bg-white">
          <table className="w-full min-w-[56rem] text-start text-sm">
            <caption className="sr-only">{o("usersTitle")}</caption>
            <thead className="bg-brand-light text-brand-deep">
              <tr>
                <th scope="col" className="px-3 py-2 text-start font-semibold">{o("col.name")}</th>
                <th scope="col" className="px-3 py-2 text-start font-semibold">{o("col.phone")}</th>
                <th scope="col" className="px-3 py-2 text-start font-semibold">{o("col.email")}</th>
                <th scope="col" className="px-3 py-2 text-start font-semibold">{o("col.role")}</th>
                <th scope="col" className="px-3 py-2 text-start font-semibold">{o("col.joined")}</th>
                <th scope="col" className="px-3 py-2 text-start font-semibold">{o("col.actions")}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((u) => (
                <tr key={u.id} className="border-t border-line align-top">
                  <th scope="row" className="px-3 py-3 text-start font-semibold text-brand">
                    {personName(u, l) ?? "—"}
                    {!u.is_active ? (
                      <span className="ms-2 text-xs font-medium text-danger">{o("inactive")}</span>
                    ) : null}
                  </th>
                  <td className="px-3 py-3 text-muted" dir="ltr">{u.phone ?? "—"}</td>
                  <td className="px-3 py-3 text-muted" dir="ltr">{u.email ?? "—"}</td>
                  <td className="px-3 py-3">
                    <div className="flex flex-wrap gap-1.5">
                      {ROLES.map((r) => (
                        <UserRoleToggle key={r} id={u.id} role={r} has={u.roles.includes(r)} />
                      ))}
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 text-muted">
                    {format.dateTime(new Date(u.created_at), { dateStyle: "medium" })}
                  </td>
                  <td className="px-3 py-3">
                    <div className="flex flex-col items-start gap-1">
                      {u.id !== me?.id ? <UserActiveToggle id={u.id} active={u.is_active} /> : null}
                      {u.id !== me?.id ? <SetupLinkButton id={u.id} /> : null}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
