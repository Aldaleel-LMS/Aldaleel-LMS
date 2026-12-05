import type { PageProps } from "@/lib/runtime/types";
import type { Metadata } from "next";
import type { Locale } from "@/i18n/routing";
import { getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { Link } from "@/i18n/navigation";
import { getCertifications } from "@/lib/catalog/queries";
import { pick } from "@/lib/i18n/pick";
import { PageContainer, PageHeader } from "@/components/content/page-header";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { CertificationBadge } from "@/components/content/certification-badge";

export async function generateMetadata({ params }: PageProps<"/[locale]/certifications">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Certs" });
  return { title: t("title"), description: t("intro") };
}

export default async function CertificationsPage({ params }: PageProps<"/[locale]/certifications">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const [t, certs] = await Promise.all([getTranslations("Certs"), getCertifications()]);
  return (
    <PageContainer>
      <PageHeader title={t("title")} intro={t("intro")} />
      {certs.length === 0 ? (
        <EmptyState>{t("noPrograms")}</EmptyState>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {certs.map((c) => (
            <li key={c.code}>
              <Card className="flex h-full flex-col gap-1">
                <div className="flex items-center gap-3">
                  <CertificationBadge code={c.code} size={72} />
                  <Link
                    href={`/certifications/view?code=${c.code}`}
                    dir="ltr"
                    className="font-latin text-2xl font-semibold text-brand no-underline hover:underline"
                  >
                    {c.code}
                  </Link>
                </div>
                <span className="text-sm text-muted">{pick(c, "name", locale as Locale)}</span>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </PageContainer>
  );
}
