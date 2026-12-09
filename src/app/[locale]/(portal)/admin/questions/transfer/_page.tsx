import type { PageProps } from "@/lib/runtime/types";
import type { Metadata } from "next";
import type { Locale } from "@/i18n/routing";
import { getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { certificationOptions } from "@/lib/admin/ops-queries";
import { scopedCourse } from "@/lib/admin/course-scope";
import { createClient } from "@/lib/supabase/server";
import { pick } from "@/lib/i18n/pick";
import { QuestionTransfer } from "@/components/exams/question-transfer";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/admin/questions/transfer">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "QuestionTransfer" });
  return { title: t("title") };
}

export default async function Page({
  params,
  searchParams,
}: PageProps<"/[locale]/admin/questions/transfer">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const courseId = scopedCourse(await searchParams);
  const supabase = await createClient();
  const [certs, { data: c }] = await Promise.all([
    certificationOptions(locale as Locale),
    courseId
      ? supabase.from("courses").select("id, title_ar, title_en").eq("id", courseId).maybeSingle()
      : Promise.resolve({ data: null }),
  ]);
  return (
    <QuestionTransfer
      base="admin"
      certifications={certs.map((x) => x.value)}
      course={c ? { id: c.id, title: pick(c, "title", locale as Locale) ?? "" } : undefined}
    />
  );
}
