import type { LayoutProps } from "@/lib/runtime/types";
import { redirect } from "next/navigation";
import { getTranslations } from "@/lib/runtime/intl-server";
import type { Locale } from "@/i18n/routing";
import { SiteHeader } from "@/components/layout/site-header";
import { PortalNav } from "@/components/portal/portal-nav";
import { TraineeNav } from "@/components/portal/trainee-nav";
import { StaffNav, staffRoleLabel } from "@/components/portal/staff-nav";
import { signOut } from "@/lib/auth/actions";
import { HelpButton } from "@/components/portal/help-button";
import { getCurrentUser } from "@/lib/auth/dal";

export const metadata = { robots: { index: false, follow: false } };

export default async function PortalLayout({ children, params }: LayoutProps<"/[locale]">) {
  const { locale } = await params;
  const user = await getCurrentUser();
  // The proxy already redirects signed-out visitors; this is the server-side guarantee.
  if (!user) redirect(`/${locale as Locale}/auth/login`);
  // An account an admin created has a temporary password: its owner must choose their own first.
  if (user.mustChangePassword) redirect(`/${locale as Locale}/auth/reset-password/?first=1`);
  // An administrator with two-step sign-in must enter the code before anything opens.
  if (user.mfaRequired) redirect(`/${locale as Locale}/auth/mfa/`);
  const [t, tp, ts] = await Promise.all([
    getTranslations("Meta"),
    getTranslations("Portal.trainee"),
    getTranslations("Portal.staff"),
  ]);
  const staff = user.roles.some((r) => r === "admin" || r === "trainer" || r === "registrar");
  const traineeOnly = user.roles.length > 0 && user.roles.every((r) => r === "student");

  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <div className="flex flex-1 flex-col md:flex-row">
        <aside className="bg-brand-deep p-3 text-sm md:w-60 md:shrink-0 md:p-4">
          <span className="mb-3 hidden px-3 text-base font-bold text-white md:block">{t("siteName")}</span>
          {traineeOnly ? (
            <>
              <span className="mb-3 hidden px-3 text-xs text-[#D5DFE1] md:block">{tp("role")}</span>
              <TraineeNav />
              <form action={signOut} className="md:mt-1">
                <input type="hidden" name="locale" value={locale} />
                <button
                  type="submit"
                  className="w-full whitespace-nowrap rounded-lg px-3 py-2.5 text-start text-[#D5DFE1] hover:bg-white/10 hover:text-white"
                >
                  {tp("logout")}
                </button>
              </form>
            </>
          ) : staff ? (
            <>
              <span className="mb-3 hidden px-3 text-xs text-[#D5DFE1] md:block">
                {ts(`role.${staffRoleLabel(user.roles)}`)}
              </span>
              <StaffNav roles={user.roles} />
              <form action={signOut} className="md:mt-1">
                <input type="hidden" name="locale" value={locale} />
                <button
                  type="submit"
                  className="w-full whitespace-nowrap rounded-lg px-3 py-2.5 text-start text-[#D5DFE1] hover:bg-white/10 hover:text-white"
                >
                  {tp("logout")}
                </button>
              </form>
            </>
          ) : (
            <PortalNav roles={user.roles} />
          )}
        </aside>
        <main id="main" className="min-w-0 flex-1 p-4 sm:p-8">
          <div className="mx-auto flex max-w-5xl flex-col gap-6">{children}</div>
        </main>
        <HelpButton />
      </div>
    </div>
  );
}
