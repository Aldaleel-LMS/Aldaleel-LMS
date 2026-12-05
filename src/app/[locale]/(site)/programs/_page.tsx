import type { PageProps } from "@/lib/runtime/types";
import type { Metadata } from "next";
import type { Locale } from "@/i18n/routing";
import { getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { Link } from "@/i18n/navigation";
import { getCategories, getCertifications, searchPrograms } from "@/lib/catalog/queries";
import { pick } from "@/lib/i18n/pick";
import { PageContainer, PageHeader } from "@/components/content/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { Card } from "@/components/ui/card";
import { buttonStyles } from "@/components/ui/button";
import { CertificationBadge } from "@/components/content/certification-badge";
import { PathwayCards } from "@/components/content/pathway-cards";

export async function generateMetadata({ params }: PageProps<"/[locale]/programs">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Catalog" });
  return { title: t("programsTitle"), description: t("programsIntro") };
}

const str = (v: string | string[] | undefined) => (typeof v === "string" ? v : undefined);

export default async function ProgramsPage({ params, searchParams }: PageProps<"/[locale]/programs">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const sp = await searchParams;
  const filters = { q: str(sp.q)?.slice(0, 80), track: str(sp.track), category: str(sp.category) };
  const [t, certs, categories, programs] = await Promise.all([
    getTranslations("Catalog"),
    getCertifications(),
    getCategories(),
    searchPrograms(filters),
  ]);
  const filtered = Boolean(filters.q || filters.track || filters.category);
  const l = locale as Locale;
  const selectClass = "min-h-11 rounded-lg border border-line bg-white px-3";

  return (
    <PageContainer>
      <PageHeader title={t("programsTitle")} intro={t("programsIntro")} />
      <form
        role="search"
        className="grid gap-3 rounded-xl border border-line bg-white p-4 sm:grid-cols-[2fr_1fr_1fr_auto] sm:items-end"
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
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          {t("trackFilter")}
          <select name="track" defaultValue={filters.track ?? ""} className={`${selectClass} font-normal`}>
            <option value="">{t("allTracks")}</option>
            {certs.map((c) => (
              <option key={c.code} value={c.code}>
                {c.code}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          {t("categoryFilter")}
          <select
            name="category"
            defaultValue={filters.category ?? ""}
            className={`${selectClass} font-normal`}
          >
            <option value="">{t("allCategories")}</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {pick(c, "name", l)}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" className={buttonStyles.primary}>
          {t("apply")}
        </button>
      </form>

      {programs.length === 0 ? (
        <>
          <EmptyState>{filtered ? t("noResults") : t("empty")}</EmptyState>
          {filtered ? null : <PathwayCards />}
        </>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {programs.map((p) => (
            <li key={p.id}>
              <Card className="flex h-full flex-col gap-2">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <CertificationBadge code={p.certification_code} size={48} />
                  {p.certification_code ? (
                    <span
                      dir="ltr"
                      className="rounded-full bg-brand-light px-2 py-0.5 font-latin font-semibold text-brand"
                    >
                      {p.certification_code}
                    </span>
                  ) : null}
                  {p.level ? (
                    <span className="rounded-full bg-canvas px-2 py-0.5 text-muted">
                      {t(`levels.${p.level}` as "levels.beginner")}
                    </span>
                  ) : null}
                </div>
                <h2 className="text-lg font-bold">
                  <Link
                    href={`/programs/view?slug=${p.slug}`}
                    className="text-brand no-underline hover:underline"
                  >
                    {pick(p, "title", l)}
                  </Link>
                </h2>
                {pick(p, "summary", l) ? (
                  <p className="line-clamp-3 text-sm text-muted">{pick(p, "summary", l)}</p>
                ) : null}
              </Card>
            </li>
          ))}
        </ul>
      )}
    </PageContainer>
  );
}
