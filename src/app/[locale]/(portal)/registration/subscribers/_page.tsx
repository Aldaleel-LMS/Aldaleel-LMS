import type { PageProps } from "@/lib/runtime/types";
import type { Metadata } from "next";
import type { Locale } from "@/i18n/routing";
import { getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { SubscribersSection } from "@/components/admin/subscribers-section";

export async function generateMetadata({ params }: PageProps<"/[locale]/registration/subscribers">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Subscribers" });
  return { title: t("title") };
}

export default async function SubscribersPage({ params, searchParams }: PageProps<"/[locale]/registration/subscribers">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  return <SubscribersSection locale={locale as Locale} sp={await searchParams} />;
}
