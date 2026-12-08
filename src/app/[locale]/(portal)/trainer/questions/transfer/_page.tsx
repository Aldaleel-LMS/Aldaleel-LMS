import type { PageProps } from "@/lib/runtime/types";
import type { Metadata } from "next";
import type { Locale } from "@/i18n/routing";
import { getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { certificationOptions } from "@/lib/admin/ops-queries";
import { QuestionTransfer } from "@/components/exams/question-transfer";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/trainer/questions/transfer">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "QuestionTransfer" });
  return { title: t("title") };
}

export default async function Page({ params }: PageProps<"/[locale]/trainer/questions/transfer">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const certs = await certificationOptions(locale as Locale);
  return <QuestionTransfer base="trainer" certifications={certs.map((c) => c.value)} />;
}
