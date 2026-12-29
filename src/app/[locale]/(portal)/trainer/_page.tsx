import type { PageProps } from "@/lib/runtime/types";
import type { Metadata } from "next";
import type { Locale } from "@/i18n/routing";
import { getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { Link } from "@/i18n/navigation";
import { requireUser } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { pick } from "@/lib/i18n/pick";
import { StatusBadge, Table } from "@/components/admin/ui";
import { EmptyState } from "@/components/ui/empty-state";
import { CourseName } from "@/components/content/course-logo";
import { PublishCourse } from "@/components/portal/publish-course";
import { TrainerInbox } from "@/components/portal/trainer-inbox";
import { TrainerNotifications } from "@/components/portal/trainer-notifications";
import { NoAccess } from "@/components/portal/no-access";

export async function generateMetadata({ params }: PageProps<"/[locale]/trainer">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Portal" });
  return { title: t("trainer") };
}

/** The courses a trainer presents (assigned to them, or with a group they teach); the admin sees all. */
export default async function TrainerPage({ params }: PageProps<"/[locale]/trainer">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const l = locale as Locale;
  const user = await requireUser(l, `/${locale}/trainer`);
  if (!user.roles.includes("trainer") && !user.roles.includes("admin")) return <NoAccess roles={user.roles} />;
  const [p, t, supabase] = await Promise.all([getTranslations("Portal"), getTranslations("Admin"), createClient()]);
  const mine = user.roles.includes("admin")
    ? null
    : [
        ...((await supabase.from("group_trainers").select("course_groups(course_id)").eq("trainer_id", user.id)).data ?? []).flatMap(
          (x) => (x.course_groups ? [x.course_groups.course_id] : []),
        ),
        ...((await supabase.from("course_trainers").select("course_id").eq("trainer_id", user.id)).data ?? []).map((x) => x.course_id),
      ];
  const query = supabase
    .from("courses")
    .select("id, title_ar, title_en, status, course_groups(enrollments(status))")
    .order("sort_order")
    .order("title_en");
  const { data: courses } = await (mine ? query.in("id", mine) : query);
  // Trainers do not read registrations, so their trainee counts come from their groups.
  const taught = mine ? ((await supabase.rpc("trainer_groups")).data ?? []) : null;
  return (
    <>
      <h1 className="text-2xl font-bold text-brand">{p("trainer")}</h1>
      {user.roles.includes("trainer") ? <TrainerNotifications /> : null}
      <h2 className="text-lg font-bold text-brand">{t("courses")}</h2>
      {(courses ?? []).length === 0 ? (
        <EmptyState>{t("list.empty")}</EmptyState>
      ) : (
        <Table head={[t("list.courseName"), t("list.status"), t("list.students"), ...(mine ? [""] : [])]}>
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
                {taught
                  ? taught.filter((g) => g.course_id === c.id).reduce((n, g) => n + g.active_trainees, 0)
                  : c.course_groups.flatMap((g) => g.enrollments).filter((e) => e.status !== "cancelled").length}
              </td>
              {mine ? (
                <td className="px-4 py-3">
                  {c.status === "archived" ? null : <PublishCourse courseId={c.id} published={c.status === "published"} />}
                </td>
              ) : null}
            </tr>
          ))}
        </Table>
      )}
      <TrainerInbox locale={l} />
    </>
  );
}
