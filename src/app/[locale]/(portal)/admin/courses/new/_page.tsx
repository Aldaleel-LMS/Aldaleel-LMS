import type { PageProps } from "@/lib/runtime/types";
import type { Locale } from "@/i18n/routing";
import { getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { AdminHeader } from "@/components/admin/ui";
import { CourseForm } from "@/components/admin/forms";
import { Card } from "@/components/ui/card";
import { trainerOptions } from "@/lib/admin/trainer-options";

export default async function NewCoursePage({ params }: PageProps<"/[locale]/admin/courses/new">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const [t, trainers] = await Promise.all([getTranslations("Admin"), trainerOptions(locale as Locale)]);
  return (
    <>
      <AdminHeader title={t("newCourse")} />
      <Card>
        <CourseForm trainers={trainers} />
      </Card>
    </>
  );
}
