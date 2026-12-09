import type { PageProps } from "@/lib/runtime/types";
import type { Metadata } from "next";
import type { Locale } from "@/i18n/routing";
import { getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { Link } from "@/i18n/navigation";
import { searchCourses } from "@/lib/catalog/queries";
import { pick } from "@/lib/i18n/pick";
import { PageContainer, PageHeader } from "@/components/content/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { Card } from "@/components/ui/card";
import { buttonStyles } from "@/components/ui/button";

export async function generateMetadata({ params }: PageProps<"/[locale]/courses">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Catalog" });
  return { title: t("programsTitle"), description: t("programsIntro") };
}

const str = (v: string | string[] | undefined) => (typeof v === "string" ? v : undefined);

export default async function CoursesPage({ params, searchParams }: PageProps<"/[locale]/courses">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const sp = await searchParams;
  const filters = { q: str(sp.q)?.slice(0, 80) };
  const [t, courses] = await Promise.all([getTranslations("Catalog"), searchCourses(filters)]);
  const filtered = Boolean(filters.q);
  const l = locale as Locale;
  const selectClass = "min-h-11 rounded-lg border border-line bg-white px-3";

  return (
    <PageContainer>
      <PageHeader title={t("programsTitle")} intro={t("programsIntro")} />
      <form
        role="search"
        className="grid gap-3 rounded-xl border border-line bg-white p-4 sm:grid-cols-[1fr_auto] sm:items-end"
      >
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          {t("searchLabel")}
          <input
            name="q"
            defaultValue={filters.q}
            placeholder={t("searchPlaceholder")}
            className={`${selectClass} font-normal`}
          />
        </label>
        <button type="submit" className={buttonStyles.primary}>
          {t("apply")}
        </button>
      </form>

      {courses.length === 0 ? (
        <>
          <EmptyState>{filtered ? t("noResults") : t("empty")}</EmptyState>
        </>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {courses.map((p) => (
            <li key={p.id}>
              <Card className="flex h-full flex-col gap-2">
                {p.level ? (
                  <span className="self-start rounded-full bg-canvas px-2 py-0.5 text-xs text-muted">
                    {t(`levels.${p.level}` as "levels.beginner")}
                  </span>
                ) : null}
                <h2 className="text-lg font-bold">
                  <Link
                    href={`/courses/view?slug=${p.slug}`}
                    className="text-brand no-underline hover:underline"
                  >
                    {pick(p, "title", l)}
                  </Link>
                </h2>
                {pick(p, "description", l) ? (
                  <p className="line-clamp-3 text-sm text-muted">{pick(p, "description", l)}</p>
                ) : null}
              </Card>
            </li>
          ))}
        </ul>
      )}
    </PageContainer>
  );
}
