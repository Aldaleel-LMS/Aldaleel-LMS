import { createTranslator } from "use-intl/core";
import ar from "@/messages/ar.json";
import en from "@/messages/en.json";
import type { Locale } from "@/i18n/routing";
import { pick } from "@/lib/i18n/pick";
import { toCsv } from "@/lib/org/csv";
import { currentOrganization, orgProgress } from "@/lib/org/queries";
import { rowAttendance, rowPercent } from "@/lib/org/stats";

/**
 * The organization progress report as CSV text, built in the browser.
 * Progress and attendance only: no payment data and no per-question answers.
 * org_employee_progress() refuses organizations the caller does not manage.
 */
export async function buildOrgCsv(orgId: string, locale: Locale): Promise<string | null> {
  const messages = locale === "ar" ? ar : en;
  const { current } = await currentOrganization(orgId);
  if (!current || current.id !== orgId) return null;
  const t = createTranslator({ locale, messages, namespace: "Org.csv" });
  const s = createTranslator({ locale, messages, namespace: "Admin.status" });
  const rows = await orgProgress(current.id);
  const status = (v: string | null) => (v ? ((s as unknown as { has(k: string): boolean }).has(v) ? (s as unknown as (k: string) => string)(v) : v) : "");
  return toCsv(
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
}
