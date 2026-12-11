import type { PageProps } from "@/lib/runtime/types";
import type { Metadata } from "next";
import type { Locale } from "@/i18n/routing";
import { getFormatter, getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { Link } from "@/i18n/navigation";
import { requireUser } from "@/lib/auth/dal";
import { pick } from "@/lib/i18n/pick";
import { myGroups } from "@/lib/trainer/queries";
import { TRIPOLI } from "@/lib/trainer/stats";
import { StatusBadge, Table } from "@/components/admin/ui";
import { EmptyState } from "@/components/ui/empty-state";
import { CourseName } from "@/components/content/course-logo";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/admin/my-groups">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Trainer.nav" });
  return { title: t("groups") };
}

export default async function Page({ params }: PageProps<"/[locale]/admin/my-groups">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const l = locale as Locale;
  const user = await requireUser(l, `/${locale}/admin/my-groups`);
  const [t, n, format, groups] = await Promise.all([
    getTranslations("Trainer"),
    getTranslations("Trainer.nav"),
    getFormatter(),
    myGroups(user),
  ]);
  const day = (d: string | null) =>
    d ? format.dateTime(new Date(`${d}T12:00:00Z`), { dateStyle: "medium" }) : "—";

  return (
    <>
      <h1 className="text-2xl font-bold text-brand">{n("groups")}</h1>
      {groups.length === 0 ? (
        <EmptyState>{t("noGroups")}</EmptyState>
      ) : (
        <Table
          head={[
            t("col.group"),
            t("col.course"),
            t("col.dates"),
            t("col.trainees"),
            t("col.sessions"),
            t("col.next"),
            t("col.status"),
          ]}
        >
          {groups.map((g) => (
            <tr key={g.group_id}>
              <td className="px-4 py-3">
                <Link href={`/admin/my-groups/view?id=${g.group_id}`} className="font-semibold">
                  {g.code}
                </Link>
              </td>
              <td className="px-4 py-3">
                <CourseName id={g.course_id} slug={g.course_slug} title={pick(g, "course_title", l)} />
              </td>
              <td className="px-4 py-3 whitespace-nowrap">
                {day(g.starts_on)} – {day(g.ends_on)}
              </td>
              <td className="px-4 py-3 font-latin">{g.active_trainees}</td>
              <td className="px-4 py-3 font-latin">
                {g.sessions_done}/{g.sessions_total}
              </td>
              <td className="px-4 py-3 whitespace-nowrap">
                {g.next_session_at
                  ? format.dateTime(new Date(g.next_session_at), {
                      dateStyle: "medium",
                      timeStyle: "short",
                      timeZone: TRIPOLI,
                    })
                  : "—"}
              </td>
              <td className="px-4 py-3">
                <StatusBadge status={g.status} />
              </td>
            </tr>
          ))}
        </Table>
      )}
    </>
  );
}
