import type { LayoutProps } from "@/lib/runtime/types";
import type { Locale } from "@/i18n/routing";
import { requireUser } from "@/lib/auth/dal";
import { NoAccess } from "@/components/portal/no-access";
import { RegistrationTabs } from "@/components/admin/registration-tabs";

export default async function RegistrationLayout({ children, params }: LayoutProps<"/[locale]/registration">) {
  const { locale } = await params;
  const user = await requireUser(locale as Locale, `/${locale}/registration`);
  if (!user.roles.includes("admin") && !user.roles.includes("registrar")) return <NoAccess roles={user.roles} />;
  return (
    <>
      <RegistrationTabs />
      {children}
    </>
  );
}
