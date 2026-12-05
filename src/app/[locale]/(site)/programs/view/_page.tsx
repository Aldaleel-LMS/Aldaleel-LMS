import type { PageProps } from "@/lib/runtime/types";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { Locale } from "@/i18n/routing";
import { getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { Link } from "@/i18n/navigation";
import { getProgramBySlug, getProgramCourses } from "@/lib/catalog/queries";
import { pick } from "@/lib/i18n/pick";
import { PageContainer, PageHeader } from "@/components/content/page-header";
import { PlainText } from "@/components/content/plain-text";
import { EmptyState } from "@/components/ui/empty-state";
import { Card } from "@/components/ui/card";
import { CertificationBadge } from "@/components/content/certification-badge";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/programs/[slug]">): Promise<Metadata> {
  const { locale, slug } = await params;
  const program = await getProgramBySlug(slug);
  if (!program) return {};
  return {
    title: pick(program, "title", locale as Locale) ?? undefined,
    description: pick(program, "summary", locale as Locale)?.slice(0, 160),
    alternates: { languages: { ar: `/ar/programs/view?slug=${slug}`, en: `/en/programs/view?slug=${slug}` } },
  };
}

export default async function ProgramPage({ params }: PageProps<"/[locale]/programs/[slug]">) {
  const { locale, slug } = await params;
  setRequestLocale(locale as Locale);
  const l = locale as Locale;
  const program = await getProgramBySlug(slug);
  if (!program) notFound();
  const [t, courses] = await Promise.all([getTranslations("Catalog"), getProgramCourses(program.id)]);
  const audience = pick(program, "audience", l);

  return (
    <PageContainer>
      <PageHeader
        eyebrow={<Link href="/programs">{t("programsTitle")}</Link>}
        title={pick(program, "title", l) ?? ""}
        intro={pick(program, "summary", l)}
      />
      <dl className="flex flex-wrap gap-6 text-sm">
        {program.certification_code ? (
          <div>
            <dt className="text-muted">{t("track")}</dt>
            <dd>
              <div className="flex items-center gap-3">
                <CertificationBadge code={program.certification_code} size={64} />
                <Link
                  href={`/certifications/view?code=${program.certification_code}`}
                  dir="ltr"
                  className="font-latin font-semibold"
                >
                  {program.certification_code}
                </Link>
              </div>
            </dd>
          </div>
        ) : null}
        {program.level ? (
          <div>
            <dt className="text-muted">{t("level")}</dt>
            <dd>{t(`levels.${program.level}` as "levels.beginner")}</dd>
          </div>
        ) : null}
      </dl>
      {audience ? (
        <Card className="flex flex-col gap-2">
          <h2 className="text-lg font-bold text-brand">{t("audience")}</h2>
          <PlainText text={audience} />
        </Card>
      ) : null}
      <section className="flex flex-col gap-4" aria-labelledby="courses">
        <h2 id="courses" className="text-2xl font-bold text-brand">
          {t("coursesInProgram")}
        </h2>
        {courses.length === 0 ? (
          <EmptyState>{t("noCourses")}</EmptyState>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2">
            {courses.map((c) => (
              <li key={c.id}>
                <Card className="flex h-full flex-col gap-2">
                  <h3 className="text-lg font-bold">
                    <Link href={`/courses/view?slug=${c.slug}`} className="text-brand no-underline hover:underline">
                      {pick(c, "title", l)}
                    </Link>
                  </h3>
                  {c.duration_hours ? (
                    <span className="text-sm text-muted">
                      {t("hours", { count: Number(c.duration_hours) })}
                    </span>
                  ) : null}
                  {pick(c, "description", l) ? (
                    <p className="line-clamp-3 text-sm text-muted">{pick(c, "description", l)}</p>
                  ) : null}
                </Card>
              </li>
            ))}
          </ul>
        )}
      </section>
    </PageContainer>
  );
}
