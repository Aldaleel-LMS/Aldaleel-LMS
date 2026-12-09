import type { PageProps } from "@/lib/runtime/types";
import type { Locale } from "@/i18n/routing";
import { getFormatter, getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { Link } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/server";
import { pick } from "@/lib/i18n/pick";
import { scopedCourse } from "@/lib/admin/course-scope";
import { AdminHeader, StatusBadge, Table } from "@/components/admin/ui";
import { EmptyState } from "@/components/ui/empty-state";

export default async function AdminGroupsPage({ params, searchParams }: PageProps<"/[locale]/admin/groups">) {
  const { locale } = await params;
  const courseId = scopedCourse(await searchParams);
  setRequestLocale(locale as Locale);
  const l = locale as Locale;
  const [t, o, format, supabase] = await Promise.all([
    getTranslations("Admin"),
    getTranslations("Ops"),
    getFormatter(),
    createClient(),
  ]);
  let query = supabase
    .from("course_groups")
    .select(
      "id, code, status, capacity, starts_on, audience, organization_name, courses(title_ar, title_en), enrollments(status)",
    )
    .order("starts_on", { ascending: false, nullsFirst: true });
  if (courseId) query = query.eq("course_id", courseId);
  const { data } = await query;
  const rows = data ?? [];
  return (
    <>
      <AdminHeader
        title={t("groups")}
        sub={!!courseId}
        action={{
          href: courseId ? `/admin/groups/new?course=${courseId}` : "/admin/groups/new",
          label: o("newGroup"),
        }}
      />
      {rows.length === 0 ? (
        <EmptyState>{t("list.empty")}</EmptyState>
      ) : (
        <Table
          head={[
            o("fields.code"),
            o("fields.course"),
            o("fields.audience"),
            o("fields.startsOn"),
            o("enrollments"),
            t("list.status"),
          ]}
        >
          {rows.map((g) => {
            const taken = g.enrollments.filter((e) => e.status !== "cancelled").length;
            return (
              <tr key={g.id}>
                <td className="px-4 py-3 font-latin" dir="ltr">
                  <Link href={`/admin/groups/edit?id=${g.id}`}>{g.code}</Link>
                </td>
                <td className="px-4 py-3">{g.courses ? pick(g.courses, "title", l) : "—"}</td>
                <td className="px-4 py-3">
                  {o(`fields.audiences.${g.audience === "organization" ? "organization" : "individual"}`)}
                  {g.audience === "organization" ? (
                    <div className="text-xs text-muted">{g.organization_name ?? "—"}</div>
                  ) : null}
                </td>
                <td className="px-4 py-3 text-muted">
                  {g.starts_on ? format.dateTime(new Date(g.starts_on), { dateStyle: "medium" }) : "—"}
                </td>
                <td className="px-4 py-3">{o("seats", { taken, capacity: g.capacity })}</td>
                <td className="px-4 py-3">
                  <StatusBadge status={g.status} />
                </td>
              </tr>
            );
          })}
        </Table>
      )}
    </>
  );
}
