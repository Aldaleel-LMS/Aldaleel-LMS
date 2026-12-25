import type { PageProps } from "@/lib/runtime/types";
import type { Metadata } from "next";
import type { Locale } from "@/i18n/routing";
import { getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { requireUser } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { pick } from "@/lib/i18n/pick";
import { EmptyState } from "@/components/ui/empty-state";
import { ExamCards } from "@/components/exams/exam-cards";
import { TraineeTabs } from "@/components/exams/trainee-tabs";

export async function generateMetadata({ params }: PageProps<"/[locale]/learn/exams">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Trainee" });
  return { title: t("myExams") };
}

/** Every exam open to this trainee, across their courses. */
export default async function MyExamsPage({ params }: PageProps<"/[locale]/learn/exams">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const l = locale as Locale;
  await requireUser(l, `/${locale}/learn/exams`);
  const [t, supabase] = await Promise.all([getTranslations("Trainee"), createClient()]);
  const { data } = await supabase.rpc("my_exams");
  const exams = data ?? [];
  const ids = [...new Set(exams.map((x) => x.course_id))];
  const { data: courses } = ids.length
    ? await supabase.from("courses").select("id, title_ar, title_en").in("id", ids)
    : { data: [] };
  const names = Object.fromEntries((courses ?? []).map((c) => [c.id, pick(c, "title", l) ?? ""]));

  return (
    <>
      <h1 className="text-2xl font-bold text-brand">{t("title")}</h1>
      <TraineeTabs />
      {exams.length === 0 ? <EmptyState>{t("noAnyExams")}</EmptyState> : <ExamCards exams={exams} courseNames={names} />}
    </>
  );
}
