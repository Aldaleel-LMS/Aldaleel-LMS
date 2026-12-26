import type { PageProps } from "@/lib/runtime/types";
import type { Metadata } from "next";
import type { Locale } from "@/i18n/routing";
import { getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { UsersSection } from "@/components/admin/users-section";

export async function generateMetadata({ params }: PageProps<"/[locale]/admin">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Portal" });
  return { title: t("admin") };
}

/** The dashboard opens on the list of users. */
export default async function AdminPage({ params, searchParams }: PageProps<"/[locale]/admin">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const [sp, t] = await Promise.all([searchParams, getTranslations("Portal")]);
  return (
    <>
      <h1 className="sr-only">{t("admin")}</h1>
      <UsersSection locale={locale as Locale} sp={sp} />
    </>
  );
}
