import type { PageProps } from "@/lib/runtime/types";
import type { Locale } from "@/i18n/routing";
import { getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { Link } from "@/i18n/navigation";
import { adminLists } from "@/lib/admin/queries";
import { pick } from "@/lib/i18n/pick";
import { AdminHeader } from "@/components/admin/ui";
import { CourseForm } from "@/components/admin/forms";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";

export default async function NewCoursePage({
  params,
  searchParams,
}: PageProps<"/[locale]/admin/courses/new">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const sp = await searchParams;
  const [t, lists] = await Promise.all([getTranslations("Admin"), adminLists()]);
  const programs = lists.programs.map((p) => ({
    value: p.id,
    label: pick(p, "title", locale as Locale) ?? "",
  }));
  const preset =
    typeof sp.program === "string" && programs.some((p) => p.value === sp.program) ? sp.program : undefined;
  return (
    <>
      <AdminHeader title={t("newCourse")} />
      {programs.length === 0 ? (
        <EmptyState>
          <Link href="/admin/programs/new">{t("newProgram")}</Link>
        </EmptyState>
      ) : (
        <Card>
          <CourseForm programs={programs} defaultProgram={preset} />
        </Card>
      )}
    </>
  );
}
