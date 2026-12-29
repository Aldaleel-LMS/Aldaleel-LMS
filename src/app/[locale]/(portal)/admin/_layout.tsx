import type { LayoutProps } from "@/lib/runtime/types";
import type { Locale } from "@/i18n/routing";
import { requireUser } from "@/lib/auth/dal";
import { NoAccess } from "@/components/portal/no-access";
import { AdminTabs } from "@/components/admin/admin-tabs";
import { ViewOnlyContent } from "@/components/admin/view-only-content";
import { CourseArea } from "@/components/admin/course-area";

export default async function AdminLayout({ children, params }: LayoutProps<"/[locale]/admin">) {
  const { locale } = await params;
  const user = await requireUser(locale as Locale, `/${locale}/admin`);
  if (!user.roles.includes("admin")) {
    const denied = <NoAccess roles={user.roles} />;
    return user.roles.includes("trainer") ? <CourseArea denied={denied}>{children}</CourseArea> : denied;
  }
  return (
    <>
      <AdminTabs />
      {user.roles.includes("trainer") ? children : <ViewOnlyContent>{children}</ViewOnlyContent>}
    </>
  );
}
