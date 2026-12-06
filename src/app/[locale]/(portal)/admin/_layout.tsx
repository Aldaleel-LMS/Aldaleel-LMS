import type { LayoutProps } from "@/lib/runtime/types";
import type { Locale } from "@/i18n/routing";
import { hasAnyRole, requireUser } from "@/lib/auth/dal";
import { NoAccess } from "@/components/portal/no-access";
import { AdminNav } from "@/components/admin/admin-nav";
import { SupabaseAlertBanner } from "@/components/admin/supabase-alert-banner";

export default async function AdminLayout({ children, params }: LayoutProps<"/[locale]/admin">) {
  const { locale } = await params;
  const user = await requireUser(locale as Locale, `/${locale}/admin`);
  if (!hasAnyRole(user, ["admin"])) return <NoAccess roles={user.roles} />;
  return (
    <>
      <AdminNav />
      <SupabaseAlertBanner />
      {children}
    </>
  );
}
