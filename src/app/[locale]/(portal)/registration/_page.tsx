import type { PageProps } from "@/lib/runtime/types";
import type { Metadata } from "next";
import type { Locale } from "@/i18n/routing";
import { getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/dal";
import { UsersSection } from "@/components/admin/users-section";

export async function generateMetadata({ params }: PageProps<"/[locale]/registration">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Portal" });
  return { title: t("registration") };
}

/** Registration and collection opens on the list of users. */
export default async function RegistrationPage({ params, searchParams }: PageProps<"/[locale]/registration">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const [sp, t, me] = await Promise.all([searchParams, getTranslations("Portal"), getCurrentUser()]);
  // The collection manager has no registering to do.
  if (me && !me.roles.includes("admin") && !me.roles.includes("registrar")) redirect(`/${locale}/registration/collection/`);
  return (
    <>
      <h1 className="sr-only">{t("registration")}</h1>
      <UsersSection locale={locale as Locale} sp={sp} base="/registration" />
    </>
  );
}
