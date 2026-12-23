import type { PageProps } from "@/lib/runtime/types";
import type { Metadata } from "next";
import type { Locale } from "@/i18n/routing";
import { getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { requireUser } from "@/lib/auth/dal";
import { pick } from "@/lib/i18n/pick";
import { myGroups, roster } from "@/lib/trainer/queries";
import { lessonPercent } from "@/lib/trainer/stats";
import { personName } from "@/lib/admin/ops-queries";
import { ProgressBar } from "@/components/learning/progress-bar";
import { Table } from "@/components/admin/ui";
import { EmptyState } from "@/components/ui/empty-state";
import { CourseName } from "@/components/content/course-logo";

export async function generateMetadata({ params }: PageProps<"/[locale]/admin/progress">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Trainer.nav" });
  return { title: t("progress") };
}

const uuid = /^[0-9a-f-]{36}$/i;
const field = "min-h-11 rounded-lg border border-line bg-white px-3 font-normal";

/** Trainees' progress for one course: lessons done, exams passed and best mark, across its groups. */
export default async function Page({ params, searchParams }: PageProps<"/[locale]/admin/progress">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const l = locale as Locale;
  const user = await requireUser(l, `/${locale}/admin/progress`);
  const sp = await searchParams;
  const [t, groups] = await Promise.all([getTranslations("Trainer"), myGroups(user)]);
  const courses = [...new Map(groups.map((g) => [g.course_id, g])).values()];
  const wanted = typeof sp.course === "string" && uuid.test(sp.course) ? sp.course : (courses[0]?.course_id ?? "");
  const inCourse = groups.filter((g) => g.course_id === wanted);
  const rows = (await Promise.all(inCourse.map(async (g) => (await roster(g.group_id)).map((r) => ({ g, r }))))).flat();

  return (
    <>
      <h1 className="text-2xl font-bold text-brand">{t("nav.progress")}</h1>
      <p className="text-sm text-muted">{t("progressPage.intro")}</p>
      {courses.length === 0 ? (
        <EmptyState>{t("noGroups")}</EmptyState>
      ) : (
        <>
          <form role="search" className="flex flex-wrap items-end gap-3">
            <label className="flex min-w-64 flex-col gap-1 text-sm font-medium">
              {t("col.course")}
              <select name="course" defaultValue={wanted} className={field}>
                {courses.map((c) => (
                  <option key={c.course_id} value={c.course_id}>
                    {pick(c, "course_title", l)}
                  </option>
                ))}
              </select>
            </label>
            <button type="submit" className="min-h-11 rounded-lg bg-brand px-4 font-semibold text-white">
              {t("progressPage.show")}
            </button>
          </form>
          {rows.length === 0 ? (
            <EmptyState>{t("progressPage.none")}</EmptyState>
          ) : (
            <Table head={[t("col.name"), t("col.group"), t("col.progress"), t("col.exams"), t("col.best")]}>
              {rows.map(({ g, r }) => {
                const pct = lessonPercent(r);
                return (
                  <tr key={`${g.group_id}-${r.enrollment_id}`} className="align-top">
                    <td className="px-4 py-3 font-semibold">
                      {personName({ full_name_ar: r.full_name_ar, full_name_en: r.full_name_en }, l) ?? "—"}
                    </td>
                    <td className="px-4 py-3">
                      <CourseName id={g.course_id} slug={g.course_slug} title={g.code} />
                    </td>
                    <td className="min-w-40 px-4 py-3">
                      {pct === null ? (
                        <span className="text-sm text-muted">—</span>
                      ) : (
                        <div className="flex flex-col gap-1">
                          <ProgressBar percent={pct} label={`${pct}%`} />
                          <span className="font-latin text-xs text-muted">
                            {pct}% · {r.lessons_done}/{r.lessons_total}
                          </span>
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 font-latin">
                      {r.exams_passed}/{r.exams_taken}
                    </td>
                    <td className="px-4 py-3 font-latin">{r.best_score === null ? "—" : `${r.best_score}%`}</td>
                  </tr>
                );
              })}
            </Table>
          )}
        </>
      )}
    </>
  );
}
