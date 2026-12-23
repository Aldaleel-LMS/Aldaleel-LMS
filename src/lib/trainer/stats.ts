// Pure helpers for the admin screens. Every number comes from recorded rows;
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

export function lessonPercent(r: { lessons_done: number; lessons_total: number }): number | null {
  return r.lessons_total === 0 ? null : Math.floor((r.lessons_done / r.lessons_total) * 100);
}

/** Request time, read outside render bodies (react-hooks/purity). */
export function requestTime(): number {
  return Date.now();
}
