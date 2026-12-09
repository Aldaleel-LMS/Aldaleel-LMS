import type { PageProps } from "@/lib/runtime/types";
import type { Locale } from "@/i18n/routing";
import { getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { courseOptions } from "@/lib/admin/ops-queries";
import { scopedCourse } from "@/lib/admin/course-scope";
import { AdminHeader } from "@/components/admin/ui";
import { GroupForm } from "@/components/admin/operations-forms";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";

export default async function NewGroupPage({
  params,
  searchParams,
}: PageProps<"/[locale]/admin/groups/new">) {
  const { locale } = await params;
  const courseId = scopedCourse(await searchParams);
  setRequestLocale(locale as Locale);
  const [o, courses] = await Promise.all([getTranslations("Ops"), courseOptions(locale as Locale)]);
  return (
    <>
      <AdminHeader title={o("newGroup")} />
      {courses.length === 0 ? (
        <EmptyState>{o("noCourses")}</EmptyState>
      ) : (
        <Card>
          {/* Delivery modes depend on the course: pick them after the first save. */}
          <GroupForm courses={courses} modes={[]} defaultCourseId={courseId} />
        </Card>
      )}
    </>
  );
}
