import type { PageProps } from "@/lib/runtime/types";
import type { Locale } from "@/i18n/routing";
import { getFormatter, getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth/dal";
import { personName } from "@/lib/admin/ops-queries";
import { ROLES } from "@/lib/validation/enrollment";
import { AdminHeader } from "@/components/admin/ui";
import { UserActiveToggle, UserRoleToggle } from "@/components/admin/operations-forms";
import { EmptyState } from "@/components/ui/empty-state";
import { buttonStyles } from "@/components/ui/button";
import { CreateUserForm } from "@/components/admin/create-user-form";
import { UserCredentialsForm } from "@/components/admin/user-credentials-form";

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
      <CreateUserForm />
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
        <ul className="flex flex-col gap-2">
          {rows.map((u) => (
            <li
              key={u.id}
              className="flex flex-col gap-3 rounded-xl border border-line bg-white p-4 md:flex-row md:items-center md:justify-between"
            >
              <div className="flex flex-col">
                <span className="font-semibold text-brand">
                  {personName(u, l) ?? "—"}
                  {!u.is_active ? (
                    <span className="ms-2 text-xs font-medium text-danger">{o("inactive")}</span>
                  ) : null}
                </span>
                <span className="text-sm text-muted" dir="ltr">
                  {[u.email, u.phone].filter(Boolean).join(" · ")}
                </span>
                <span className="text-xs text-muted">
                  {o("joined")} {format.dateTime(new Date(u.created_at), { dateStyle: "medium" })}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {ROLES.map((r) => (
                  <UserRoleToggle key={r} id={u.id} role={r} has={u.roles.includes(r)} />
                ))}
                {u.id !== me?.id ? <UserActiveToggle id={u.id} active={u.is_active} /> : null}
              </div>
              {u.id !== me?.id ? <UserCredentialsForm id={u.id} email={u.email} /> : null}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
