import type { PageProps } from "@/lib/runtime/types";
import type { Locale } from "@/i18n/routing";
import { getFormatter, getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { Link } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/server";
import { formatCode, normalizeCode } from "@/lib/certificates/code";
import { pick } from "@/lib/i18n/pick";
import { scopedCourse } from "@/lib/admin/course-scope";
import { TRIPOLI } from "@/lib/trainer/stats";
import { AdminHeader, StatusBadge, Table } from "@/components/admin/ui";
import { EmptyState } from "@/components/ui/empty-state";
import { buttonStyles } from "@/components/ui/button";
import { CourseName } from "@/components/content/course-logo";

export default async function Page({ params, searchParams }: PageProps<"/[locale]/admin/certificates">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const l = locale as Locale;
  const sp = await searchParams;
  const courseId = scopedCourse(sp);
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 80) : "";
  const supabase = await createClient();
  let query = supabase
    .from("issued_certificates")
    .select(
      "id, type, holder_name_ar, holder_name_en, course_title_ar, course_title_en, issued_at, revoked_at, verification_code, enrollments!inner(course_groups!inner(course_id))",
    )
    .order("issued_at", { ascending: false })
    .limit(100);
  if (courseId) query = query.eq("enrollments.course_groups.course_id", courseId);
  if (q) {
    const code = normalizeCode(q);
    const safe = q.replace(/[%,()*]/g, " ");
    query = query.or(
      [
        code ? `verification_code.eq.${code}` : null,
        `holder_name_ar.ilike.*${safe}*`,
        `holder_name_en.ilike.*${safe}*`,
      ]
        .filter(Boolean)
        .join(","),
    );
  }
  const [t, format, { data: certs }, { data: groups }] = await Promise.all([
    getTranslations("Certificates"),
    getFormatter(),
    query,
    supabase.rpc("trainer_groups", { p_all: true }),
  ]);
  const rows = certs ?? [];
  const eligible = (groups ?? []).filter(
    (g) => g.active_trainees > 0 && (!courseId || g.course_id === courseId),
  );

  return (
    <>
      <AdminHeader title={t("adminTitle")} sub={!!courseId} />
      <p className="text-sm text-muted">{t("adminIntro")}</p>

      <section className="flex flex-col gap-3" aria-labelledby="issue">
        <h2 id="issue" className="text-lg font-bold text-brand">
          {t("issueFromGroup")}
        </h2>
        {eligible.length === 0 ? (
          <EmptyState>{t("noGroups")}</EmptyState>
        ) : (
          <ul className="flex flex-wrap gap-2">
            {eligible.map((g) => (
              <li key={g.group_id}>
                <Link href={`/admin/certificates/group?id=${g.group_id}`} className={buttonStyles.secondary}>
                  <span className="font-latin">{g.code}</span>
                  <CourseName title={pick(g, "course_title", l)} className="text-sm font-normal text-muted" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="flex flex-col gap-3" aria-labelledby="issued">
        <h2 id="issued" className="text-lg font-bold text-brand">
          {t("issuedList")}
        </h2>
        <form method="get" className="flex flex-wrap gap-2">
          {courseId ? (
            <>
              <input type="hidden" name="id" value={courseId} />
              <input type="hidden" name="tab" value="certificates" />
            </>
          ) : null}
          <input
            name="q"
            defaultValue={q}
            maxLength={80}
            aria-label={t("search")}
            placeholder={t("search")}
            className="min-h-11 flex-1 rounded-lg border border-line bg-white px-3"
          />
          <button type="submit" className={buttonStyles.secondary}>
            {t("searchButton")}
          </button>
        </form>
        {rows.length === 0 ? (
          <EmptyState>{q ? t("noMatch") : t("noneIssued")}</EmptyState>
        ) : (
          <Table head={[t("holder"), t("course"), t("type"), t("issuedOn"), t("code"), t("status")]}>
            {rows.map((c) => (
              <tr key={c.id}>
                <td className="px-4 py-3">
                  <Link href={`/admin/certificates/view?id=${c.id}`} className="font-semibold">
                    {pick(c, "holder_name", l)}
                  </Link>
                </td>
                <td className="px-4 py-3">
                  <CourseName title={pick(c, "course_title", l)} />
                </td>
                <td className="px-4 py-3">
                  {t(`types.${c.type === "attendance" ? "attendance" : "completion"}`)}
                </td>
                <td className="px-4 py-3 whitespace-nowrap">
                  {format.dateTime(new Date(c.issued_at), { dateStyle: "medium", timeZone: TRIPOLI })}
                </td>
                <td className="px-4 py-3 font-latin text-xs whitespace-nowrap" dir="ltr">
                  {formatCode(c.verification_code)}
                </td>
                <td className="px-4 py-3">
                  <StatusBadge status={c.revoked_at ? "revoked" : "valid"} />
                </td>
              </tr>
            ))}
          </Table>
        )}
      </section>
    </>
  );
}
