import type { PageProps } from "@/lib/runtime/types";
import type { Metadata } from "next";
import type { Locale } from "@/i18n/routing";
import { getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { SettingsPage } from "@/components/content/settings-page";

export async function generateMetadata({ params }: PageProps<"/[locale]/consulting">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Pages" });
  return { title: t("consultingTitle") };
}

export default async function Page({ params }: PageProps<"/[locale]/consulting">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const t = await getTranslations("Pages");
  return <SettingsPage settingKey="page.consulting" title={t("consultingTitle")} />;
}
