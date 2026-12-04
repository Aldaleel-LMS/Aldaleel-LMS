import type { PageProps } from "@/lib/runtime/types";
import type { Metadata } from "next";
import type { Locale } from "@/i18n/routing";
import { setRequestLocale } from "@/lib/runtime/intl-server";
import { ArticleDetail, articleMetadata } from "@/components/content/article-views";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/knowledge/[slug]">): Promise<Metadata> {
  const { locale, slug } = await params;
  return articleMetadata(slug, locale as Locale);
}

export default async function Page({ params }: PageProps<"/[locale]/knowledge/[slug]">) {
  const { locale, slug } = await params;
  setRequestLocale(locale as Locale);
  return <ArticleDetail section="knowledge" slug={slug} />;
}
