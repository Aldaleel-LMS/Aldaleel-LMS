import type { PageProps } from "@/lib/runtime/types";
import type { Metadata } from "next";
import type { Locale } from "@/i18n/routing";
import { getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { PageContainer, PageHeader } from "@/components/content/page-header";
import { AtpSection } from "@/components/content/atp-section";

export async function generateMetadata({ params }: PageProps<"/[locale]">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Site" });
  return { title: t("atpName") };
}

export default async function Page({ params }: PageProps<"/[locale]">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const t = await getTranslations("Site");
  return (
    <PageContainer>
      <PageHeader title={t("atpName")} />
      <AtpSection certificate />
    </PageContainer>
  );
}
