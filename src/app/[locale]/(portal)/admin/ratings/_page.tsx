import type { PageProps } from "@/lib/runtime/types";
import type { Locale } from "@/i18n/routing";
import { getFormatter, getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { createClient } from "@/lib/supabase/server";
import { pick } from "@/lib/i18n/pick";
import { scopedCourse } from "@/lib/admin/course-scope";
import { personName } from "@/lib/admin/ops-queries";
import { TRIPOLI } from "@/lib/trainer/stats";
import { TestimonialApproval } from "@/components/admin/trainer-forms";
import { AdminHeader, Table } from "@/components/admin/ui";
import { EmptyState } from "@/components/ui/empty-state";
import { CourseName } from "@/components/content/course-logo";

export default async function Page({ params, searchParams }: PageProps<"/[locale]/admin/ratings">) {
  const { locale } = await params;
  const courseId = scopedCourse(await searchParams);
  setRequestLocale(locale as Locale);
  const l = locale as Locale;
  const supabase = await createClient();
  let query = supabase
    .from("course_ratings")
    .select(
      "id, rating, comment, created_at, publish_consent, show_name, approved_at, profiles(full_name_ar, full_name_en), enrollments!inner(course_groups!inner(code, course_id, courses(id, title_ar, title_en)))",
    )
    .order("created_at", { ascending: false })
    .limit(200);
  if (courseId) query = query.eq("enrollments.course_groups.course_id", courseId);
  const [t, format, { data }] = await Promise.all([getTranslations("Ratings"), getFormatter(), query]);
  const rows = data ?? [];
  const byCourse = new Map<string, { title: string; sum: number; n: number }>();
  for (const r of rows) {
    const c = r.enrollments?.course_groups?.courses;
    if (!c) continue;
    const cur = byCourse.get(c.id) ?? { title: pick(c, "title", l) ?? "", sum: 0, n: 0 };
    byCourse.set(c.id, { ...cur, sum: cur.sum + r.rating, n: cur.n + 1 });
  }

  return (
    <>
      <AdminHeader title={t("title")} sub={!!courseId} />
      <p className="text-sm text-muted">{t("intro")}</p>
      {rows.length === 0 ? (
        <EmptyState>{t("none")}</EmptyState>
      ) : (
        <>
          <Table head={[t("course"), t("count"), t("average")]}>
            {[...byCourse.entries()].map(([id, c]) => (
              <tr key={id}>
                <td className="px-4 py-3 font-semibold">
                  <CourseName id={id} title={c.title} size="sm" />
                </td>
                <td className="px-4 py-3 font-latin">{c.n}</td>
                <td className="px-4 py-3 font-latin">
                  {format.number(c.sum / c.n, { maximumFractionDigits: 1 })} / 5
                </td>
              </tr>
            ))}
          </Table>
          <Table head={[t("trainee"), t("course"), t("rating"), t("comment"), t("date"), t("publishing")]}>
            {rows.map((r) => (
              <tr key={r.id}>
                <td className="px-4 py-3">{personName(r.profiles, l) ?? "—"}</td>
                <td className="px-4 py-3">
                  {r.enrollments?.course_groups?.courses ? (
                    <CourseName
                      id={r.enrollments.course_groups.courses.id}
                      title={pick(r.enrollments.course_groups.courses, "title", l)}
                    />
                  ) : (
                    "—"
                  )}
                  <div className="font-latin text-xs text-muted">{r.enrollments?.course_groups?.code}</div>
                </td>
                <td className="px-4 py-3 font-latin" aria-label={t("ratingOf", { rating: r.rating })}>
                  {"★".repeat(r.rating)}
                  <span className="text-line">{"★".repeat(5 - r.rating)}</span>
                </td>
                <td className="px-4 py-3">{r.comment ?? "—"}</td>
                <td className="px-4 py-3 whitespace-nowrap">
                  {format.dateTime(new Date(r.created_at), { dateStyle: "medium", timeZone: TRIPOLI })}
                </td>
                <td className="px-4 py-3">
                  {r.publish_consent && r.comment ? (
                    <>
                      <p className="text-xs text-muted">{r.show_name ? t("withName") : t("noName")}</p>
                      <TestimonialApproval id={r.id} approved={!!r.approved_at} />
                    </>
                  ) : (
                    <span className="text-muted">{t("noConsent")}</span>
                  )}
                </td>
              </tr>
            ))}
          </Table>
        </>
      )}
    </>
  );
}
