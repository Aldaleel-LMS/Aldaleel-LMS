import type { Metadata } from "next";
import type { Locale } from "@/i18n/routing";
import { getFormatter, getTranslations, setRequestLocale } from "next-intl/server";
import { hasAnyRole, requireUser } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { NoAccess } from "@/components/portal/no-access";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";

export async function generateMetadata({ params }: PageProps<"/[locale]/admin">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Portal" });
  return { title: t("admin") };
}

export default async function AdminPage({ params }: PageProps<"/[locale]/admin">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const user = await requireUser(locale as Locale, `/${locale}/admin`);
  if (!hasAnyRole(user, ["admin"])) return <NoAccess roles={user.roles} />;

  const [t, common, format, supabase] = await Promise.all([
    getTranslations("Portal"),
    getTranslations("Common"),
    getFormatter(),
    createClient(),
  ]);
  // RLS lets only admins read these; a non-admin would get zero rows.
  const [users, roles, audit] = await Promise.all([
    supabase.from("profiles").select("id", { count: "exact", head: true }),
    supabase.from("roles").select("code", { count: "exact", head: true }),
    supabase
      .from("audit_logs")
      .select("id, action, entity, entity_id, created_at")
      .order("created_at", { ascending: false })
      .limit(10),
  ]);

  return (
    <>
      <div>
        <span className="text-sm text-muted">{t("admin")}</span>
        <h1 className="text-2xl font-bold text-brand">{t("admin")}</h1>
        <p className="mt-1 max-w-3xl text-muted">{t("adminIntro")}</p>
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xl border border-line bg-white p-4">
          <span className="text-sm text-muted">{t("adminUsers")}</span>
          <div className="font-latin text-2xl font-semibold text-brand">{users.count ?? "—"}</div>
        </div>
        <div className="rounded-xl border border-line bg-white p-4">
          <span className="text-sm text-muted">{t("adminRoles")}</span>
          <div className="font-latin text-2xl font-semibold text-brand">{roles.count ?? "—"}</div>
        </div>
      </div>
      <Card className="flex flex-col gap-3">
        <h2 className="text-lg font-bold text-brand">{t("adminAudit")}</h2>
        {audit.data && audit.data.length > 0 ? (
          <ul className="flex flex-col divide-y divide-line text-sm">
            {audit.data.map((row) => (
              <li key={row.id} className="flex flex-wrap justify-between gap-2 py-2">
                <span dir="ltr" className="font-latin">
                  {row.entity} · {row.action} · {row.entity_id}
                </span>
                <time dateTime={row.created_at} className="text-muted">
                  {format.dateTime(new Date(row.created_at), { dateStyle: "medium", timeStyle: "short" })}
                </time>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState>{common("noContentYet")}</EmptyState>
        )}
      </Card>
    </>
  );
}
