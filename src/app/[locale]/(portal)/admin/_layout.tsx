import type { LayoutProps } from "@/lib/runtime/types";
import type { Locale } from "@/i18n/routing";
import { requireUser } from "@/lib/auth/dal";
import { NoAccess } from "@/components/portal/no-access";
import { AdminTabs } from "@/components/admin/admin-tabs";

export default async function AdminLayout({ children, params }: LayoutProps<"/[locale]/admin">) {
  const { locale } = await params;
  const user = await requireUser(locale as Locale, `/${locale}/admin`);
  if (!user.roles.includes("admin")) return <NoAccess roles={user.roles} />;
  return (
    <>
      <AdminTabs />
      {children}
    </>
  );
}
