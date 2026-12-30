import type { PageProps } from "@/lib/runtime/types";
import type { Metadata } from "next";
import type { Locale } from "@/i18n/routing";
import { getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { Link } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/server";
import { pick } from "@/lib/i18n/pick";
import { AdminHeader, StatusBadge, Table } from "@/components/admin/ui";
import { buttonStyles } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { CourseName } from "@/components/content/course-logo";
import { CourseMenu } from "@/components/admin/course-menu";
import { getCurrentUser } from "@/lib/auth/dal";

const STATUSES = ["published", "draft", "archived"] as const;

export async function generateMetadata({ params }: PageProps<"/[locale]/admin/courses">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "AdminTabs" });
  return { title: t("courses") };
}

export default async function AdminCoursesPage({ params, searchParams }: PageProps<"/[locale]/admin/courses">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const l = locale as Locale;
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 100).toLowerCase() : "";
  const status = STATUSES.find((s) => s === sp.status);
  const [t, s, supabase, user] = await Promise.all([
    getTranslations("Admin"),
    getTranslations("Admin.status"),
    createClient(),
    getCurrentUser(),
  ]);
  const trains = !!user?.roles.includes("trainer");
  let query = supabase
    .from("courses")
    .select("id, title_ar, title_en, status, course_groups(enrollments(status))")
    .order("sort_order")
    .order("title_en");
  if (status) query = query.eq("status", status);
  const { data } = await query;
  const rows = (data ?? []).filter((c) => !q || `${c.title_ar} ${c.title_en}`.toLowerCase().includes(q));
  const input = "min-h-11 rounded-lg border border-line bg-white px-3 font-normal";
  return (
    <>
      <AdminHeader title={t("courses")} action={{ href: "/admin/courses/new", label: t("newCourse") }} />
      <form role="search" className="flex flex-wrap items-end gap-3">
        <label className="flex min-w-64 flex-1 flex-col gap-1 text-sm font-medium">
          {t("list.search")}
          <input name="q" defaultValue={q} dir="auto" className={input} />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium">
          {t("list.status")}
          <select name="status" defaultValue={status ?? ""} className={input}>
            <option value="">{t("list.allStatuses")}</option>
            {STATUSES.map((x) => (
              <option key={x} value={x}>
                {s(x)}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" className={buttonStyles.secondary}>
          {t("list.searchButton")}
        </button>
      </form>
      {rows.length === 0 ? (
        <EmptyState>{t("list.empty")}</EmptyState>
      ) : (
        <Table head={[t("list.courseName"), t("list.status"), t("list.students"), t("course.tab.details")]}>
          {rows.map((c) => (
            <tr key={c.id}>
              <td className="px-4 py-3">
                <div className="flex items-center gap-2">
                  {/* The name opens the content, which only a trainer sees; settings are under the dots in the last column. */}
                  {trains ? (
                    <Link href={`/admin/courses/edit?id=${c.id}`}>
                      <CourseName id={c.id} title={pick(c, "title", l)} size="sm" />
                    </Link>
                  ) : (
                    <CourseName id={c.id} title={pick(c, "title", l)} size="sm" />
                  )}
                </div>
              </td>
              <td className="px-4 py-3">
                <StatusBadge status={c.status} />
              </td>
              <td className="px-4 py-3">
                {c.course_groups.flatMap((g) => g.enrollments).filter((e) => e.status !== "cancelled").length}
              </td>
              <td className="px-4 py-1">
                <CourseMenu courseId={c.id} />
              </td>
            </tr>
          ))}
        </Table>
      )}
    </>
  );
}
