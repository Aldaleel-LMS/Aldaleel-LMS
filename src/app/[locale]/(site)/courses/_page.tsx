import type { PageProps } from "@/lib/runtime/types";
import type { Metadata } from "next";
import type { Locale } from "@/i18n/routing";
import { getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { searchCourses } from "@/lib/catalog/queries";
import { PageContainer, PageHeader } from "@/components/content/page-header";
import { CourseCard } from "@/components/content/course-card";
import { buttonStyles } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { orderByDefinitions } from "@/lib/admin/course-definitions";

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
          {courses.map((p) => (
            <li key={p.id}>
              <CourseCard course={p} locale={l} />
            </li>
          ))}
        </ul>
      )}
    </PageContainer>
  );
}
