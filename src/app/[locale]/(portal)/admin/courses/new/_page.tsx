import type { PageProps } from "@/lib/runtime/types";
import type { Locale } from "@/i18n/routing";
import { getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { courseFormOptions } from "@/lib/admin/queries";
import { AdminHeader } from "@/components/admin/ui";
import { CourseForm } from "@/components/admin/forms";
import { Card } from "@/components/ui/card";

export default async function NewCoursePage({ params }: PageProps<"/[locale]/admin/courses/new">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const [t, options] = await Promise.all([getTranslations("Admin"), courseFormOptions(locale as Locale)]);
  return (
    <>
      <AdminHeader title={t("newCourse")} />
      <Card>
        <CourseForm categories={options.categories} tracks={options.tracks} usedSlugs={options.usedSlugs} />
      </Card>
    </>
  );
}
