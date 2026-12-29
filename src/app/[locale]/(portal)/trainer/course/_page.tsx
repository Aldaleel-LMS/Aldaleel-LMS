import type { PageProps } from "@/lib/runtime/types";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { Locale } from "@/i18n/routing";
import { getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { requireUser } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { pick } from "@/lib/i18n/pick";
import { uuid } from "@/lib/validation/common";
import { ProtectContent } from "@/components/learning/protect-content";
import { CourseDocuments, CourseVideos } from "@/components/learning/course-material";
import { NoAccess } from "@/components/portal/no-access";

export async function generateMetadata({ params }: PageProps<"/[locale]/trainer/course">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Portal" });
  return { title: t("trainer") };
}

/** A course's videos and documents. What opens is decided by the database, as for trainees. */
export default async function TrainerCoursePage({ params }: PageProps<"/[locale]/trainer/course">) {
  const { locale, id } = await params;
  setRequestLocale(locale as Locale);
  const l = locale as Locale;
  const user = await requireUser(l, `/${locale}/trainer/course?id=${id}`);
  if (!user.roles.includes("trainer") && !user.roles.includes("admin")) return <NoAccess roles={user.roles} />;
  if (!uuid.safeParse(id).success) notFound();
  const [t, supabase] = await Promise.all([getTranslations("Portal"), createClient()]);
  const { data: course } = await supabase.from("courses").select("id, title_ar, title_en").eq("id", id).maybeSingle();
  if (!course) notFound();
  return (
    <>
      <ProtectContent />
      <h1 className="text-2xl font-bold text-brand">{pick(course, "title", l)}</h1>
      <h2 className="text-lg font-bold text-brand">{t("videos")}</h2>
      <CourseVideos courseId={course.id} locale={l} />
      <h2 className="text-lg font-bold text-brand">{t("documents")}</h2>
      <CourseDocuments courseId={course.id} locale={l} />
    </>
  );
}
