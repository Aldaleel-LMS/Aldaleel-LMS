import type { LayoutProps } from "@/lib/runtime/types";
import { Suspense } from "react";
import type { Locale } from "@/i18n/routing";
import { hasAnyRole, requireUser } from "@/lib/auth/dal";
import { NoAccess } from "@/components/portal/no-access";
import { OrgNav } from "@/components/org/org-nav";

export default async function OrgLayout({ children, params }: LayoutProps<"/[locale]/org">) {
  const { locale } = await params;
  const user = await requireUser(locale as Locale, `/${locale}/org`);
  if (!hasAnyRole(user, ["org_admin"])) return <NoAccess roles={user.roles} />;
  return (
    <>
      <Suspense>
        <OrgNav />
      </Suspense>
      {children}
    </>
  );
}
