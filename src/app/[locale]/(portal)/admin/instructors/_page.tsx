import type { PageProps } from "@/lib/runtime/types";
import type { Metadata } from "next";
import type { Locale } from "@/i18n/routing";
import { getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { InstructorStatistics } from "@/components/admin/instructor-statistics";
import { loadStatistics } from "@/lib/statistics/load";

export async function generateMetadata({ params }: PageProps<"/[locale]/admin/instructors">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Statistics" });
  return { title: t("instructorsTitle") };
}

export default async function InstructorStatisticsPage({ params }: PageProps<"/[locale]/admin/instructors">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const data = await loadStatistics(locale as Locale);
  return <InstructorStatistics {...data} />;
}
