/** One registration, as the statistics count it. */
export type Registration = {
  trainerId: string;
  program: string;
  status: "pending" | "active" | "completed" | "expired" | "cancelled";
  userId: string;
  name: string;
  userNo: string;
  reg: string;
  date: string;
};

export const STATUSES = ["pending", "active", "completed", "expired", "cancelled"] as const;
/** The programmes always shown, even before anyone registers in them. */
export const PROGRAMS = ["PMP", "CAPM", "RMP", "ACP", "CP", "PMOCP"];

export type Filters = { trainer: string; program: string; status: string; from: string; to: string };
export const NO_FILTERS: Filters = { trainer: "", program: "", status: "", from: "", to: "" };
/** Stands for registrations that have no trainer yet, so totals add up. */
export const NO_TRAINER = "none";

export function matches(r: Registration, f: Filters): boolean {
  return (
    (!f.trainer || r.trainerId === f.trainer) &&
    (!f.program || r.program === f.program) &&
    (!f.status || r.status === f.status) &&
    (!f.from || r.date >= f.from) &&
    (!f.to || r.date <= f.to)
  );
}

export function programsIn(rows: Registration[]): string[] {
  return [...new Set([...PROGRAMS, ...rows.map((r) => r.program)])];
}

/** Counts for one group of registrations. Cancelled ones are only counted on their own. */
export function summarize(rows: Registration[], programs: string[]) {
  const kept = rows.filter((r) => r.status !== "cancelled");
  const count = (status: Registration["status"]) => rows.filter((r) => r.status === status).length;
  return {
    total: kept.length,
    trainees: new Set(kept.map((r) => r.userId)).size,
    perProgram: programs.map((p) => new Set(kept.filter((r) => r.program === p).map((r) => r.userId)).size),
    active: count("active"),
    completed: count("completed"),
    cancelled: count("cancelled"),
  };
}
