import type { PageProps } from "@/lib/runtime/types";
import type { Metadata } from "next";
import type { Locale } from "@/i18n/routing";
import { getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { requireUser } from "@/lib/auth/dal";
import { TutorPage } from "@/components/tutor/tutor-page";

export async function generateMetadata({ params }: PageProps<"/[locale]/trainer/tutor">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Tutor" });
  return { title: t("title") };
}

export default async function Page({ params }: PageProps<"/[locale]/trainer/tutor">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  await requireUser(locale as Locale, `/${locale}/trainer/tutor`);
  return <TutorPage />;
}
