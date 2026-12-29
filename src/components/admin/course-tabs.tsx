import { getTranslations } from "@/lib/runtime/intl-server";
import { Link } from "@/i18n/navigation";
import { COURSE_TABS, type CourseTab } from "@/lib/admin/course-scope";
import { getCurrentUser } from "@/lib/auth/dal";

export async function CourseTabs({ courseId, active }: { courseId: string; active: CourseTab }) {
  const [t, user] = await Promise.all([getTranslations("Admin.course"), getCurrentUser()]);
  // A trainer works on the content and on what the administration sent them; settings stay with the administration,
  // and so does sending certificates to trainers.
  const roles = user?.roles ?? [];
  const admin = roles.includes("admin");
  const trainer = roles.includes("trainer");
  const tabs = COURSE_TABS.filter((x) => {
    if (x === "details") return admin;
    if (x === "students" || x === "groups") return admin || trainer;
    if (x === "certificates") return trainer && !admin;
    return trainer;
  });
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
