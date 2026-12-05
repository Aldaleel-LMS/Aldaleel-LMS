import { getFormatter, getLocale, getTranslations } from "@/lib/runtime/intl-server";
import { notFound } from "next/navigation";
import type { Locale } from "@/i18n/routing";
import { Link } from "@/i18n/navigation";
import { getArticle, listArticles } from "@/lib/catalog/queries";
import { pick } from "@/lib/i18n/pick";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageContainer, PageHeader } from "./page-header";
import { PlainText } from "./plain-text";

type Section = "knowledge" | "news";
const TYPES: Record<Section, ("article" | "news" | "knowledge")[]> = {
  knowledge: ["knowledge", "article"],
  news: ["news"],
};

export async function ArticleList({ section }: { section: Section }) {
  const [locale, t, format, articles] = await Promise.all([
    getLocale(),
    getTranslations("Articles"),
    getFormatter(),
    listArticles(TYPES[section]),
  ]);
  const l = locale as Locale;
  return (
    <PageContainer>
      <PageHeader title={t(`${section}Title`)} intro={t(`${section}Intro`)} />
      {articles.length === 0 ? (
        <EmptyState>{t("empty")}</EmptyState>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {articles.map((a) => (
            <li key={a.id}>
              <Card className="flex h-full flex-col gap-2">
                {a.published_at ? (
                  <time dateTime={a.published_at} className="text-xs text-muted">
                    {format.dateTime(new Date(a.published_at), { dateStyle: "long" })}
                  </time>
                ) : null}
                <Link
                  href={`/${section}/view?slug=${a.slug}`}
                  className="text-lg font-bold text-brand no-underline hover:underline"
                >
                  {pick(a, "title", l)}
                </Link>
                {pick(a, "excerpt", l) ? (
                  <p className="line-clamp-3 text-sm text-muted">{pick(a, "excerpt", l)}</p>
                ) : null}
              </Card>
            </li>
          ))}
        </ul>
      )}
    </PageContainer>
  );
}

export async function ArticleDetail({ section, slug }: { section: Section; slug: string }) {
  const article = await getArticle(slug);
  if (!article || !TYPES[section].includes(article.type as "news")) notFound();
  const [locale, t, format] = await Promise.all([getLocale(), getTranslations("Articles"), getFormatter()]);
  const l = locale as Locale;
  return (
    <PageContainer>
      <PageHeader
        eyebrow={<Link href={`/${section}`}>{t(`${section}Title`)}</Link>}
        title={pick(article, "title", l) ?? ""}
        intro={pick(article, "excerpt", l)}
      />
      {article.published_at ? (
        <p className="-mt-4 text-sm text-muted">
          {t("publishedOn", { date: format.dateTime(new Date(article.published_at), { dateStyle: "long" }) })}
        </p>
      ) : null}
      <Card>
        <PlainText text={pick(article, "body", l)} className="max-w-3xl" />
      </Card>
    </PageContainer>
  );
}

export async function articleMetadata(slug: string, locale: Locale) {
  const article = await getArticle(slug);
  if (!article) return {};
  return {
    title: pick(article, "title", locale) ?? undefined,
    description: pick(article, "excerpt", locale)?.slice(0, 160),
  };
}
