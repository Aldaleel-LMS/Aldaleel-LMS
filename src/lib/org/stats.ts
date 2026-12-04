import type { Database } from "@/lib/supabase/database.types";

export type ProgressRow = Database["public"]["Functions"]["org_employee_progress"]["Returns"][number];

const n = (v: number | null) => v ?? 0;

export function rowPercent(r: ProgressRow): number | null {
  return r.enrollment_id && n(r.lessons_total) > 0
    ? Math.floor((n(r.lessons_done) / n(r.lessons_total)) * 100)
    : null;
}

export function rowAttendance(r: ProgressRow): number | null {
  const counted = n(r.present) + n(r.late) + n(r.absent);
  return counted === 0 ? null : Math.round(((n(r.present) + n(r.late)) / counted) * 100);
}

/**
 * The seven dashboard indicators. Rows are one per employee and sponsored
 * enrollment, so employees are counted by member id. Averages are null without data.
 */
export function orgSummary(rows: ProgressRow[]) {
  const members = new Map<string, ProgressRow[]>();
  for (const r of rows) members.set(r.member_id, [...(members.get(r.member_id) ?? []), r]);
  const all = [...members.values()];
  const trained = rows.filter((r) => r.enrollment_id);
  const percents = trained.map(rowPercent).filter((v): v is number => v !== null);
  const marks = trained.reduce(
    (a, r) => ({
      attended: a.attended + n(r.present) + n(r.late),
      counted: a.counted + n(r.present) + n(r.late) + n(r.absent),
    }),
    { attended: 0, counted: 0 },
  );
  return {
    employees: all.length,
    registered: all.filter((m) => m[0].registered).length,
    trainees: all.filter((m) => m.some((r) => r.enrollment_id)).length,
    completed: trained.filter((r) => r.enrollment_status === "completed").length,
    progress: percents.length ? Math.round(percents.reduce((s, v) => s + v, 0) / percents.length) : null,
    attendance: marks.counted ? Math.round((marks.attended / marks.counted) * 100) : null,
    certificates: trained.reduce((s, r) => s + n(r.certificates), 0),
  };
}

/** Employees without an account, and registered employees with no sponsored training. */
export function untrained(rows: ProgressRow[]) {
  const byMember = new Map<string, ProgressRow>();
  const trainedIds = new Set(rows.filter((r) => r.enrollment_id).map((r) => r.member_id));
  for (const r of rows) if (!trainedIds.has(r.member_id)) byMember.set(r.member_id, r);
  return [...byMember.values()];
}
