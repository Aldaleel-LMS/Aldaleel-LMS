import type { PageProps } from "@/lib/runtime/types";
import type { Metadata } from "next";
import type { Locale } from "@/i18n/routing";
import { getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { ArticleList } from "@/components/content/article-views";

export async function generateMetadata({ params }: PageProps<"/[locale]/knowledge">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Articles" });
  return { title: t("knowledgeTitle") };
}

export default async function Page({ params }: PageProps<"/[locale]/knowledge">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  return <ArticleList section="knowledge" />;
}
