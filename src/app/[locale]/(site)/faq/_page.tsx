import type { PageProps } from "@/lib/runtime/types";
import type { Metadata } from "next";
import type { Locale } from "@/i18n/routing";
import { getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { PageContainer, PageHeader } from "@/components/content/page-header";
import { FaqList } from "@/components/content/faq-list";

export async function generateMetadata({ params }: PageProps<"/[locale]/faq">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Pages" });
  return { title: t("faqTitle") };
}

export default async function Page({ params }: PageProps<"/[locale]/faq">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const t = await getTranslations("Pages");
  return (
    <PageContainer>
      <PageHeader title={t("faqTitle")} />
      <FaqList />
    </PageContainer>
  );
}
