import type { PageProps } from "@/lib/runtime/types";
import type { Metadata } from "next";
import type { Locale } from "@/i18n/routing";
import { getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { Link } from "@/i18n/navigation";
import { requireUser } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { pick } from "@/lib/i18n/pick";
import { AdminHeader, StatusBadge, Table } from "@/components/admin/ui";
import { EmptyState } from "@/components/ui/empty-state";
import { CourseName } from "@/components/content/course-logo";
import { NoAccess } from "@/components/portal/no-access";

export async function generateMetadata({ params }: PageProps<"/[locale]/trainer">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Portal" });
  return { title: t("trainer") };
}

/** The courses as the admin panel lists them; a trainer manages them. */
export default async function TrainerPage({ params }: PageProps<"/[locale]/trainer">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const l = locale as Locale;
  const user = await requireUser(l, `/${locale}/trainer`);
  if (!user.roles.includes("trainer") && !user.roles.includes("admin")) return <NoAccess roles={user.roles} />;
  const [p, t, supabase] = await Promise.all([getTranslations("Portal"), getTranslations("Admin"), createClient()]);
  const { data: courses } = await supabase
    .from("courses")
    .select("id, title_ar, title_en, status, course_groups(enrollments(status))")
    .order("sort_order")
    .order("title_en");
  return (
    <>
      <h1 className="text-2xl font-bold text-brand">{p("trainer")}</h1>
      <AdminHeader title={t("courses")} action={{ href: "/admin/courses/new", label: t("newCourse") }} />
      {(courses ?? []).length === 0 ? (
        <EmptyState>{t("list.empty")}</EmptyState>
      ) : (
        <Table head={[t("list.courseName"), t("list.status"), t("list.students")]}>
          {(courses ?? []).map((c) => (
            <tr key={c.id}>
              <td className="px-4 py-3">
                <Link href={`/admin/courses/edit?id=${c.id}`}>
                  <CourseName id={c.id} title={pick(c, "title", l)} size="sm" />
                </Link>
              </td>
              <td className="px-4 py-3">
                <StatusBadge status={c.status} />
              </td>
              <td className="px-4 py-3">
                {c.course_groups.flatMap((g) => g.enrollments).filter((e) => e.status !== "cancelled").length}
              </td>
            </tr>
          ))}
        </Table>
      )}
    </>
  );
}
