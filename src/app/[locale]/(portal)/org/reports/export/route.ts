import { hasLocale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { routing } from "@/i18n/routing";
import { getCurrentUser, hasAnyRole } from "@/lib/auth/dal";
import { pick } from "@/lib/i18n/pick";
import { toCsv } from "@/lib/org/csv";
import { currentOrganization, orgProgress } from "@/lib/org/queries";
import { rowAttendance, rowPercent } from "@/lib/org/stats";

// Progress and attendance only: no payment data and no per-question answers.
// org_employee_progress() refuses organizations the caller does not manage.
export async function GET(request: Request, { params }: RouteContext<"/[locale]/org/reports/export">) {
  const { locale: raw } = await params;
  const locale = hasLocale(routing.locales, raw) ? raw : routing.defaultLocale;
  const user = await getCurrentUser();
  if (!user || !hasAnyRole(user, ["org_admin"])) return new Response("Forbidden", { status: 403 });
  const org = new URL(request.url).searchParams.get("org") ?? undefined;
  const { current } = await currentOrganization(org);
  if (!current || (org && current.id !== org)) return new Response("Not found", { status: 404 });
  const [t, s, rows] = await Promise.all([
    getTranslations({ locale, namespace: "Org.csv" }),
    getTranslations({ locale, namespace: "Admin.status" }),
    orgProgress(current.id),
  ]);
  const status = (v: string | null) => (v ? (s.has(v) ? s(v as "pending") : v) : "");
  const csv = toCsv(
    [
      t("employee"),
      t("email"),
      t("employeeNo"),
      t("account"),
      t("course"),
      t("group"),
      t("startsOn"),
      t("endsOn"),
      t("status"),
      t("lessonsDone"),
      t("lessonsTotal"),
      t("progress"),
      t("present"),
      t("late"),
      t("absent"),
      t("excused"),
      t("attendance"),
      t("examsTaken"),
      t("examsPassed"),
      t("certificates"),
    ],
    rows.map((r) => [
      r.employee_name,
      r.employee_email,
      r.employee_no,
      r.registered ? t("yes") : t("no"),
      pick(r, "course_title", locale),
      r.group_code,
      r.starts_on,
      r.ends_on,
      status(r.enrollment_status),
      r.lessons_done,
      r.lessons_total,
      rowPercent(r),
      r.present,
      r.late,
      r.absent,
      r.excused,
      rowAttendance(r),
      r.exams_taken,
      r.exams_passed,
      r.certificates,
    ]),
  );
  const day = new Date().toISOString().slice(0, 10);
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="organization-report-${day}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
