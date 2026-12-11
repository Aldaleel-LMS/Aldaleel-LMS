import type { PageProps } from "@/lib/runtime/types";
import type { Metadata } from "next";
import type { Locale } from "@/i18n/routing";
import { getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { Link } from "@/i18n/navigation";
import { searchCourses } from "@/lib/catalog/queries";
import { pick } from "@/lib/i18n/pick";
import { PageContainer, PageHeader } from "@/components/content/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { CourseLogo } from "@/components/content/course-logo";
import { PlainText } from "@/components/content/plain-text";
import { orderByDefinitions } from "@/lib/admin/course-definitions";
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
  const [t, found] = await Promise.all([getTranslations("Catalog"), searchCourses(filters)]);
  const courses = orderByDefinitions(found);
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
        <ul className="grid items-start gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {courses.map((p) => {
            const title = pick(p, "title", l);
            const description = pick(p, "description", l);
            const audience = pick(p, "audience", l);
            return (
              <li key={p.id}>
                {/* Choosing a course opens its brief in place; the full page is one link away. */}
                <details className="group rounded-xl border border-line bg-white shadow-sm open:border-brand-2 open:shadow-md">
                  <summary className="flex cursor-pointer list-none items-center gap-4 rounded-xl p-4 hover:bg-brand-light [&::-webkit-details-marker]:hidden">
                    <CourseLogo id={p.id} slug={p.slug} />
                    <h2 className="flex-1 text-base font-bold leading-7 text-brand">{title}</h2>
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 20 20"
                      className="size-5 shrink-0 text-muted transition-transform group-open:rotate-180"
                    >
                      <path d="M5 8l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="2" />
                    </svg>
                    <span className="sr-only">{t("showBrief")}</span>
                  </summary>
                  <div className="flex flex-col gap-3 border-t border-line px-4 pb-4 pt-3">
                    <h3 className="text-sm font-bold text-brand">{t("brief")}</h3>
                    {description ? (
                      <PlainText text={description} className="text-sm leading-7 text-ink" />
                    ) : (
                      <p className="text-sm text-muted">{t("noBrief")}</p>
                    )}
                    {p.duration_hours || p.level || audience ? (
                      <dl className="grid gap-1 text-sm">
                        {p.duration_hours ? (
                          <div className="flex gap-2">
                            <dt className="font-semibold">{t("duration")}:</dt>
                            <dd>{t("hours", { count: Number(p.duration_hours) })}</dd>
                          </div>
                        ) : null}
                        {p.level ? (
                          <div className="flex gap-2">
                            <dt className="font-semibold">{t("level")}:</dt>
                            <dd>{t(`levels.${p.level}` as "levels.beginner")}</dd>
                          </div>
                        ) : null}
                        {audience ? (
                          <div className="flex flex-col gap-0.5">
                            <dt className="font-semibold">{t("audience")}:</dt>
                            <dd className="line-clamp-3 text-muted">{audience}</dd>
                          </div>
                        ) : null}
                      </dl>
                    ) : null}
                    <Link
                      href={`/courses/view?slug=${p.slug}`}
                      className={`${buttonStyles.primary} self-start no-underline`}
                    >
                      {t("courseDetails")}
                    </Link>
                  </div>
                </details>
              </li>
            );
          })}
        </ul>
      )}
    </PageContainer>
  );
}
