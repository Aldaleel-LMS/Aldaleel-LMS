import type { LayoutProps } from "@/lib/runtime/types";
import type { Locale } from "@/i18n/routing";
import { hasAnyRole, requireUser } from "@/lib/auth/dal";
import { NoAccess } from "@/components/portal/no-access";
import { RegistrarNav } from "@/components/registrar/registrar-nav";

export default async function RegistrarLayout({ children, params }: LayoutProps<"/[locale]/registrar">) {
  const { locale } = await params;
  const user = await requireUser(locale as Locale, `/${locale}/registrar`);
  if (!hasAnyRole(user, ["registrar"])) return <NoAccess roles={user.roles} />;
  return (
    <>
      <div className="print:hidden">
        <RegistrarNav />
      </div>
      {children}
    </>
  );
}
