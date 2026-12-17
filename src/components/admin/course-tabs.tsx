import { getTranslations } from "@/lib/runtime/intl-server";
import { SortableNav } from "@/components/ui/sortable-nav";
import { COURSE_TABS, type CourseTab } from "@/lib/admin/course-scope";

export async function CourseTabs({ courseId, active }: { courseId: string; active: CourseTab }) {
  const t = await getTranslations("Admin");
  const tf = await getTranslations("TrainingFiles");
  return (
    <SortableNav
      ariaLabel={t("course.tabsNav")}
      orderKey="course-tabs"
      variant="underline"
      items={COURSE_TABS.map((tab) => ({
        key: tab,
        href:
          tab === "details"
            ? `/admin/courses/edit?id=${courseId}`
            : `/admin/courses/edit?id=${courseId}&tab=${tab}`,
        label: tab === "details" ? t("course.details") : tab === "files" ? tf("tab") : t(tab),
        active: tab === active,
      }))}
    />
  );
}
