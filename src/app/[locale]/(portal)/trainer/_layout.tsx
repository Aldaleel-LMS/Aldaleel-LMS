import type { LayoutProps } from "@/lib/runtime/types";
import type { Locale } from "@/i18n/routing";
import { hasAnyRole, requireUser } from "@/lib/auth/dal";
import { NoAccess } from "@/components/portal/no-access";
import { TrainerNav } from "@/components/trainer/trainer-nav";

export default async function TrainerLayout({ children, params }: LayoutProps<"/[locale]/trainer">) {
  const { locale } = await params;
  const user = await requireUser(locale as Locale, `/${locale}/trainer`);
  if (!hasAnyRole(user, ["trainer"])) return <NoAccess roles={user.roles} />;
  return (
    <>
      <TrainerNav />
      {children}
    </>
  );
}
