import type { LayoutProps } from "@/lib/runtime/types";
import type { Locale } from "@/i18n/routing";
import { hasAnyRole, requireUser } from "@/lib/auth/dal";
import { NoAccess } from "@/components/portal/no-access";
import { AdminNav } from "@/components/admin/admin-nav";
import { AdminAccessGate } from "@/components/admin/admin-access-gate";
import { SupabaseAlertBanner } from "@/components/admin/supabase-alert-banner";

export default async function AdminLayout({ children, params }: LayoutProps<"/[locale]/admin">) {
  const { locale } = await params;
  const user = await requireUser(locale as Locale, `/${locale}/admin`);
  // Admins and trainers share this dashboard; a trainer sees only the trainer's sections.
  if (!hasAnyRole(user, ["trainer"])) return <NoAccess roles={user.roles} />;
  const isAdmin = user.roles.includes("admin");
  return (
    <>
      <AdminNav roles={user.roles} />
      {isAdmin ? <SupabaseAlertBanner /> : null}
      <AdminAccessGate roles={user.roles} denied={<NoAccess roles={user.roles} />}>
        {children}
      </AdminAccessGate>
    </>
  );
}
