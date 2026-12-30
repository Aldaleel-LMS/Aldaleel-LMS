import { getTranslations } from "@/lib/runtime/intl-server";
import { Link } from "@/i18n/navigation";
import { COURSE_TABS, type CourseTab } from "@/lib/admin/course-scope";
import { getCurrentUser } from "@/lib/auth/dal";

export async function CourseTabs({ courseId, active }: { courseId: string; active: CourseTab }) {
  const [t, user] = await Promise.all([getTranslations("Admin.course"), getCurrentUser()]);
  // Tabs are the trainer's: content, and what the administration sent them. The administration reaches
  // a course's settings through the dots after its name.
  const roles = user?.roles ?? [];
  const tabs = COURSE_TABS.filter((x) => {
    if (!roles.includes("trainer") || x === "details") return false;
    return x === "students" || x === "groups" || x === "certificates" ? !roles.includes("admin") : true;
  });
  if (tabs.length === 0) return null;
  return (
    <nav aria-label={t("tabsNav")} className="flex gap-1 overflow-x-auto border-b border-line">
      {tabs.map((tab) => (
        <Link
          key={tab}
          href={`/admin/courses/edit?id=${courseId}${tab === "content" ? "" : `&tab=${tab}`}`}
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
