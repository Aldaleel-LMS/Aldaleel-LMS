import type { PageProps } from "@/lib/runtime/types";
import type { Locale } from "@/i18n/routing";
import { getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { AdminHeader } from "@/components/admin/ui";
import { CourseForm } from "@/components/admin/forms";
import { Card } from "@/components/ui/card";

export default async function NewCoursePage({ params }: PageProps<"/[locale]/admin/courses/new">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const t = await getTranslations("Admin");
  return (
    <>
      <AdminHeader title={t("newCourse")} />
      <Card>
        <CourseForm />
      </Card>
    </>
  );
}
