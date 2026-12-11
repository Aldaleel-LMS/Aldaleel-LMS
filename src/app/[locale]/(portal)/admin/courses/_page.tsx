import type { PageProps } from "@/lib/runtime/types";
import type { Locale } from "@/i18n/routing";
import { getFormatter, getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { Link } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/server";
import { pick } from "@/lib/i18n/pick";
import { AdminHeader, StatusBadge, Table } from "@/components/admin/ui";
import { EmptyState } from "@/components/ui/empty-state";
import { CourseName } from "@/components/content/course-logo";

export default async function AdminCoursesPage({ params }: PageProps<"/[locale]/admin/courses">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const l = locale as Locale;
  const [t, format, supabase] = await Promise.all([getTranslations("Admin"), getFormatter(), createClient()]);
  const { data } = await supabase
    .from("courses")
    .select("id, title_ar, title_en, status, updated_at")
    .order("sort_order")
    .order("title_en");
  const rows = data ?? [];
  return (
    <>
      <AdminHeader title={t("courses")} action={{ href: "/admin/courses/new", label: t("newCourse") }} />
      {rows.length === 0 ? (
        <EmptyState>{t("list.empty")}</EmptyState>
      ) : (
        <Table head={[t("list.courseName"), t("list.status"), t("list.updated")]}>
          {rows.map((c) => (
            <tr key={c.id}>
              <td className="px-4 py-3">
                <Link href={`/admin/courses/edit?id=${c.id}`}>
                  <CourseName id={c.id} title={pick(c, "title", l)} size="sm" />
                </Link>
              </td>
              <td className="px-4 py-3">
                <StatusBadge status={c.status} />
              </td>
              <td className="px-4 py-3 text-muted">
                {format.dateTime(new Date(c.updated_at), { dateStyle: "medium" })}
              </td>
            </tr>
          ))}
        </Table>
      )}
    </>
  );
}
