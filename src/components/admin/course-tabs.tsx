import { getTranslations } from "@/lib/runtime/intl-server";
import { Link } from "@/i18n/navigation";
import { COURSE_TABS, type CourseTab } from "@/lib/admin/course-scope";

export async function CourseTabs({ courseId, active }: { courseId: string; active: CourseTab }) {
  const t = await getTranslations("Admin");
  return (
    <nav
      aria-label={t("course.tabsNav")}
      className="-mx-1 flex gap-1 overflow-x-auto border-b border-line pb-px"
    >
      {COURSE_TABS.map((tab) => {
        const on = tab === active;
        const href =
          tab === "details"
            ? `/admin/courses/edit?id=${courseId}`
            : `/admin/courses/edit?id=${courseId}&tab=${tab}`;
        return (
          <Link
            key={tab}
            href={href}
            aria-current={on ? "page" : undefined}
            className={`whitespace-nowrap border-b-2 px-3 py-2.5 text-sm no-underline ${
              on ? "border-brand font-semibold text-brand" : "border-transparent text-muted hover:text-brand"
            }`}
          >
            {tab === "details" ? t("course.details") : t(tab)}
          </Link>
        );
      })}
    </nav>
  );
}
