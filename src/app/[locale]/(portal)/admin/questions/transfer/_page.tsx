import type { PageProps } from "@/lib/runtime/types";
import type { Metadata } from "next";
import type { Locale } from "@/i18n/routing";
import { getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { scopedCourse } from "@/lib/admin/course-scope";
import { createClient } from "@/lib/supabase/server";
import { isAdmin } from "@/lib/auth/dal";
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
  // A trainer without the admin role imports into, and exports, the questions they proposed.
  if (!(await isAdmin())) return <QuestionTransfer base="trainer" />;
  const courseId = scopedCourse(await searchParams);
  const supabase = await createClient();
  const { data: c } = courseId
    ? await supabase.from("courses").select("id, title_ar, title_en").eq("id", courseId).maybeSingle()
    : { data: null };
  return (
    <QuestionTransfer
      base="admin"
      course={c ? { id: c.id, title: pick(c, "title", locale as Locale) ?? "" } : undefined}
    />
  );
}
