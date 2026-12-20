import type { PageProps } from "@/lib/runtime/types";
import type { Metadata } from "next";
import type { Locale } from "@/i18n/routing";
import { getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { requireUser } from "@/lib/auth/dal";
import { Card } from "@/components/ui/card";
import { ProfileForm } from "@/components/portal/profile-form";
import { PasswordForm } from "@/components/portal/password-form";
import { MfaCard } from "@/components/portal/mfa-card";

export async function generateMetadata({ params }: PageProps<"/[locale]/account">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Account" });
  return { title: t("title") };
}

export default async function AccountPage({ params }: PageProps<"/[locale]/account">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const user = await requireUser(locale as Locale, `/${locale}/account`);
  const [t, portal] = await Promise.all([getTranslations("Account"), getTranslations("Portal")]);

  return (
    <>
      <h1 className="text-2xl font-bold text-brand">{t("title")}</h1>
      <Card className="flex flex-col gap-2">
        <span className="text-sm text-muted">{portal("rolesLabel")}</span>
        <ul className="flex flex-wrap gap-2">
          {user.roles.map((r) => (
            <li key={r} className="rounded-full bg-brand-light px-3 py-1 text-sm text-brand-deep">
              {portal(`role.${r}`)}
            </li>
          ))}
        </ul>
        {user.email ? (
          <span dir="ltr" className="font-latin text-sm text-muted">
            {user.email}
          </span>
        ) : null}
      </Card>
      <Card className="flex flex-col gap-4">
        <h2 className="text-lg font-bold text-brand">{t("profile")}</h2>
        {user.profile ? <ProfileForm profile={user.profile} /> : null}
      </Card>
      <Card className="flex flex-col gap-4">
        <h2 className="text-lg font-bold text-brand">{t("password.title")}</h2>
        <PasswordForm />
      </Card>
      {user.roles.includes("admin") ? (
        <Card className="flex flex-col gap-4">
          <h2 className="text-lg font-bold text-brand">{t("mfa.title")}</h2>
          <MfaCard />
        </Card>
      ) : null}
    </>
  );
}
