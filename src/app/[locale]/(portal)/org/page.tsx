import type { Metadata } from "next";
import type { Locale } from "@/i18n/routing";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { displayName, hasAnyRole, requireUser } from "@/lib/auth/dal";
import { NoAccess } from "@/components/portal/no-access";
import { EmptyState } from "@/components/ui/empty-state";

export async function generateMetadata({ params }: PageProps<"/[locale]/org">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Portal" });
  return { title: t("org") };
}

export default async function Page({ params }: PageProps<"/[locale]/org">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const user = await requireUser(locale as Locale, `/${locale}/org`);
  if (!hasAnyRole(user, ["org_admin"])) return <NoAccess roles={user.roles} />;
  const t = await getTranslations("Portal");
  const name = displayName(user, locale as Locale);

  return (
    <>
      <div>
        <span className="text-sm text-muted">{t("org")}</span>
        <h1 className="text-2xl font-bold text-brand">
          {name ? t("welcome", { name }) : t("welcomeNoName")}
        </h1>
      </div>

      <EmptyState>{t("orgEmpty")}</EmptyState>
    </>
  );
}
