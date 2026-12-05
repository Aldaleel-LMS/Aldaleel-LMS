import type { PageProps } from "@/lib/runtime/types";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { Locale } from "@/i18n/routing";
import { getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { Link } from "@/i18n/navigation";
import { getCertifications, getProgramsForTrack } from "@/lib/catalog/queries";
import { pick } from "@/lib/i18n/pick";
import { PageContainer, PageHeader } from "@/components/content/page-header";
import { PlainText } from "@/components/content/plain-text";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { CertificationBadge } from "@/components/content/certification-badge";
import { PathwayDetails } from "@/components/content/pathway-details";
import { isPathway } from "@/lib/site/content";

async function findCert(code: string) {
  return (await getCertifications()).find((c) => c.code === code.toUpperCase()) ?? null;
}

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/certifications/[code]">): Promise<Metadata> {
  const { locale, code } = await params;
  const cert = await findCert(code);
  if (!cert) return {};
  return { title: `${cert.code} · ${pick(cert, "name", locale as Locale)}` };
}

export default async function CertificationPage({ params }: PageProps<"/[locale]/certifications/[code]">) {
  const { locale, code } = await params;
  setRequestLocale(locale as Locale);
  const l = locale as Locale;
  const cert = await findCert(code);
  if (!cert) notFound();
  const [t, programs] = await Promise.all([getTranslations("Certs"), getProgramsForTrack(cert.code)]);
  const description = pick(cert, "description", l);

  return (
    <PageContainer>
      <div className="flex items-center gap-3">
        <CertificationBadge code={cert.code} size={112} />
        <PageHeader
          eyebrow={<Link href="/certifications">{t("title")}</Link>}
          title={`${cert.code} · ${pick(cert, "name", l)}`}
        />
      </div>
      <Card>
        {description ? <PlainText text={description} /> : <p className="text-muted">{t("noDescription")}</p>}
      </Card>
      <p className="text-sm text-muted">{t("intro")}</p>
      {isPathway(cert.code) ? <PathwayDetails code={cert.code} /> : null}
      <section className="flex flex-col gap-4" aria-labelledby="track-programs">
        <h2 id="track-programs" className="text-2xl font-bold text-brand">
          {t("programsForTrack")}
        </h2>
        {programs.length === 0 ? (
          <EmptyState>{t("noPrograms")}</EmptyState>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2">
            {programs.map((p) => (
              <li key={p.id}>
                <Card className="flex h-full flex-col gap-2">
                  <Link
                    href={`/programs/view?slug=${p.slug}`}
                    className="text-lg font-bold text-brand no-underline hover:underline"
                  >
                    {pick(p, "title", l)}
                  </Link>
                  {pick(p, "summary", l) ? (
                    <p className="line-clamp-3 text-sm text-muted">{pick(p, "summary", l)}</p>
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
