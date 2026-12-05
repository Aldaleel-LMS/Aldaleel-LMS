import type { PageProps } from "@/lib/runtime/types";
import type { Metadata } from "next";
import type { Locale } from "@/i18n/routing";
import { getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { getPublicSettings } from "@/lib/catalog/queries";
import { safeHttpsUrl, SOCIAL_ACCOUNTS } from "@/lib/site/content";
import { pick } from "@/lib/i18n/pick";
import { PageContainer, PageHeader } from "@/components/content/page-header";
import { ContactForm } from "@/components/content/request-forms";
import { Card } from "@/components/ui/card";

export async function generateMetadata({ params }: PageProps<"/[locale]/contact">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Pages" });
  return { title: t("contactTitle") };
}

export default async function ContactPage({ params }: PageProps<"/[locale]/contact">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const [t, settings] = await Promise.all([getTranslations("Pages"), getPublicSettings()]);
  const value = (key: string) => {
    const row = settings.get(key);
    return row ? pick(row, "value", locale as Locale) : null;
  };
  const details = [
    { label: t("email"), value: value("contact.email"), href: (v: string) => `mailto:${v}`, ltr: true },
    {
      label: t("phone"),
      value: value("contact.phone"),
      href: (v: string) => `tel:${v.replace(/\s/g, "")}`,
      ltr: true,
    },
    { label: t("address"), value: value("contact.address"), href: null, ltr: false },
  ].filter((d) => d.value);
  const whatsapp = value("contact.whatsapp")?.replace(/\D/g, "");
  const links = [
    { label: "WhatsApp", href: whatsapp ? `https://wa.me/${whatsapp}` : null },
    ...SOCIAL_ACCOUNTS.map(([key, label]) => ({ label, href: safeHttpsUrl(value(key)) })),
  ].filter((x) => x.href);

  return (
    <PageContainer>
      <PageHeader title={t("contactTitle")} intro={t("contactIntro")} />
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <ContactForm />
        </Card>
        {details.length + links.length > 0 ? (
          <Card className="flex flex-col gap-3 self-start">
            <h2 className="text-lg font-bold text-brand">{t("contactDetails")}</h2>
            <dl className="flex flex-col gap-3 text-sm">
              {details.map((d) => (
                <div key={d.label}>
                  <dt className="text-muted">{d.label}</dt>
                  <dd
                    dir={d.ltr ? "ltr" : undefined}
                    className={d.ltr ? "text-start font-latin" : "whitespace-pre-line"}
                  >
                    {d.href ? <a href={d.href(d.value!)}>{d.value}</a> : d.value}
                  </dd>
                </div>
              ))}
            </dl>
            {links.map((x) => (
              <a key={x.label} href={x.href!} target="_blank" rel="noopener noreferrer" className="text-sm">
                {x.label}
              </a>
            ))}
          </Card>
        ) : null}
      </div>
    </PageContainer>
  );
}
