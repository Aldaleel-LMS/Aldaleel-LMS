import type { PageProps } from "@/lib/runtime/types";
import type { Metadata } from "next";
import type { Locale } from "@/i18n/routing";
import { getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { getPublicSettings, listPublishedCourseOptions } from "@/lib/catalog/queries";
import { pick } from "@/lib/i18n/pick";
import { PageContainer, PageHeader } from "@/components/content/page-header";
import { PlainText } from "@/components/content/plain-text";
import { QuotationForm } from "@/components/content/request-forms";
import { Card } from "@/components/ui/card";

export async function generateMetadata({ params }: PageProps<"/[locale]/corporate">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Pages" });
  return { title: t("corporateTitle") };
}

export default async function CorporatePage({ params }: PageProps<"/[locale]/corporate">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const [t, settings, courses] = await Promise.all([
    getTranslations("Pages"),
    getPublicSettings(),
    listPublishedCourseOptions(),
  ]);
  const row = settings.get("page.corporate");
  const text = row ? pick(row, "value", locale as Locale) : null;
  return (
    <PageContainer>
      <PageHeader title={t("corporateTitle")} intro={t("corporateIntro")} />
      {text ? (
        <Card>
          <PlainText text={text} />
        </Card>
      ) : null}
      <section id="quote" className="scroll-mt-48 lg:scroll-mt-28">
        <Card>
          <QuotationForm
            courses={courses.map((c) => ({ id: c.id, label: pick(c, "title", locale as Locale) ?? "" }))}
          />
        </Card>
      </section>
    </PageContainer>
  );
}
