import { getTranslations } from "@/lib/runtime/intl-server";
import { Link } from "@/i18n/navigation";
import { COURSE_TABS, type CourseTab } from "@/lib/admin/course-scope";

export async function CourseTabs({ courseId, active }: { courseId: string; active: CourseTab }) {
  const t = await getTranslations("Admin.course");
  return (
    <nav aria-label={t("tabsNav")} className="flex gap-1 overflow-x-auto border-b border-line">
      {COURSE_TABS.map((tab) => (
        <Link
          key={tab}
          href={`/admin/courses/edit?id=${courseId}${tab === "details" ? "" : `&tab=${tab}`}`}
          aria-current={tab === active ? "page" : undefined}
          className={`-mb-px whitespace-nowrap border-b-2 px-3 py-2 text-sm font-semibold no-underline ${
            tab === active ? "border-brand text-brand" : "border-transparent text-muted hover:text-brand"
          }`}
        >
          {t(`tab.${tab}`)}
        </Link>
      ))}
    </nav>
  );
}
