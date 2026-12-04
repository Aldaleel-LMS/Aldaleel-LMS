const DAY = /^\d{4}-\d{2}-\d{2}$/;

function valid(v: unknown): string | null {
  if (typeof v !== "string" || !DAY.test(v)) return null;
  const d = new Date(`${v}T00:00:00Z`);
  return Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== v ? null : v;
}

function shift(day: string, days: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/**
 * The overview's date range from ?from=&to= (Tripoli calendar days, both included).
 * Missing or invalid values fall back to the last 30 days; a reversed range is swapped.
 */
export function dashboardRange(from: unknown, to: unknown, today: string) {
  let end = valid(to) ?? today;
  let start = valid(from) ?? shift(end, -29);
  if (start > end) [start, end] = [end, start];
  return { from: start, to: end };
}

export const METRICS = [
  "new_users",
  "enrollments",
  "enrollments_pending",
  "enrollments_confirmed",
  "enrollments_completed",
  "enrollments_cancelled",
  "payments_pending",
  "payments_approved",
  "revenue_lyd",
  "open_groups",
  "exam_attempts",
  "exam_passed",
  "certificates",
  "ratings",
  "rating_average",
  "requests_new",
  "ai_messages",
] as const;
export type Metric = (typeof METRICS)[number];

/** Rows from admin_dashboard() as a lookup; unknown names are dropped, missing ones are null. */
export function toMetrics(rows: { metric: string; value: number | string | null }[]) {
  const out = Object.fromEntries(METRICS.map((m) => [m, null])) as Record<Metric, number | null>;
  for (const r of rows) {
    if ((METRICS as readonly string[]).includes(r.metric)) {
      out[r.metric as Metric] = r.value === null ? null : Number(r.value);
    }
  }
  return out;
}

/** Fields that differ between an audit row's before and after snapshots. */
export function changedFields(
  before: Record<string, unknown> | null,
  after: Record<string, unknown> | null,
): string[] {
  const keys = new Set([...Object.keys(before ?? {}), ...Object.keys(after ?? {})]);
  return [...keys]
    .filter((k) => k !== "updated_at" && JSON.stringify(before?.[k]) !== JSON.stringify(after?.[k]))
    .sort();
}
