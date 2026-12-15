import type { PageProps } from "@/lib/runtime/types";
import type { Metadata } from "next";
import type { Locale } from "@/i18n/routing";
import { getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { SettingsPage } from "@/components/content/settings-page";
import { AboutPlatform } from "@/components/content/about-platform";
import { AtpSection } from "@/components/content/atp-section";

export async function generateMetadata({ params }: PageProps<"/[locale]/about">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Pages" });
  return { title: t("aboutTitle") };
}

export default async function Page({ params }: PageProps<"/[locale]/about">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const t = await getTranslations("Pages");
  return (
    <SettingsPage settingKey="page.about" title={t("aboutTitle")}>
      <>
        <AboutPlatform />
        <AtpSection certificate />
      </>
    </SettingsPage>
  );
}
