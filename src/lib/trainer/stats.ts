// Pure helpers for the trainer portal. Every number comes from recorded rows;
// nothing is estimated, and an empty input gives null (shown as "—").

export const TRIPOLI = "Africa/Tripoli";

/** Calendar day (YYYY-MM-DD) of an instant in Tripoli time. */
export function tripoliDay(instant: number | string | Date): string {
  const d = typeof instant === "number" || typeof instant === "string" ? new Date(instant) : instant;
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: TRIPOLI,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
}

type Timed = { starts_at: string; ends_at: string };

/** Splits sessions into today (Tripoli), later and earlier, each sorted for display. */
export function splitSessions<T extends Timed>(sessions: T[], now: number) {
  const today = tripoliDay(now);
  const byStart = [...sessions].sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at));
  return {
    today: byStart.filter((s) => tripoliDay(s.starts_at) === today),
    upcoming: byStart.filter((s) => tripoliDay(s.starts_at) > today),
    past: byStart.filter((s) => tripoliDay(s.starts_at) < today).reverse(),
  };
}

/** Attendance opens 15 minutes before a session starts (the database enforces the same). */
export function attendanceOpen(session: { starts_at: string }, now: number): boolean {
  return Date.parse(session.starts_at) - 15 * 60 * 1000 <= now;
}

type RosterRow = {
  lessons_done: number;
  lessons_total: number;
  present: number;
  late: number;
  absent: number;
  excused: number;
  exams_taken: number;
  exams_passed: number;
};

/** Present or late out of every recorded mark, excluding excused absences. */
export function attendanceRate(r: Pick<RosterRow, "present" | "late" | "absent">): number | null {
  const counted = r.present + r.late + r.absent;
  return counted === 0 ? null : Math.round(((r.present + r.late) / counted) * 100);
}

export function lessonPercent(r: Pick<RosterRow, "lessons_done" | "lessons_total">): number | null {
  return r.lessons_total === 0 ? null : Math.floor((r.lessons_done / r.lessons_total) * 100);
}

/** Group-level report figures from the roster. */
export function groupSummary(rows: RosterRow[]) {
  const progress = rows.map(lessonPercent).filter((v): v is number => v !== null);
  const marks = rows.reduce(
    (acc, r) => ({
      present: acc.present + r.present,
      late: acc.late + r.late,
      absent: acc.absent + r.absent,
    }),
    { present: 0, late: 0, absent: 0 },
  );
  const taken = rows.reduce((n, r) => n + r.exams_taken, 0);
  const passed = rows.reduce((n, r) => n + r.exams_passed, 0);
  return {
    trainees: rows.length,
    avgProgress:
      progress.length === 0 ? null : Math.round(progress.reduce((a, b) => a + b, 0) / progress.length),
    attendanceRate: attendanceRate(marks),
    passRate: taken === 0 ? null : Math.round((passed / taken) * 100),
  };
}

/** Request time, read outside render bodies (react-hooks/purity). */
export function requestTime(): number {
  return Date.now();
}
