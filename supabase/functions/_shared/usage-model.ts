// Shared, dependency-free model for the Supabase Control Center.
// Imported by the supabase-usage Edge Function (Deno) and by the admin page (Next.js),
// so alerts, forecasts and costs are computed the same way in both places.
// Keep this file free of runtime-specific APIs and imports.

/** Where a number comes from. The UI shows this next to every figure. */
export type SourceKind =
  | "live" // read directly from Postgres or a Supabase API
  | "calculated" // derived from live figures
  | "estimated" // partial source or projection
  | "published" // Supabase's published plan quota or price list
  | "manual" // entered by an administrator in the SUPABASE tab
  | "unavailable"; // no supported source for this value

export type Unit = "bytes" | "count" | "number" | "percent" | "usd";

export type Figure = { value: number | null; kind: SourceKind; unit: Unit; note?: string };

export const unavailable = (unit: Unit, note?: string): Figure => ({ value: null, kind: "unavailable", unit, note });
export const fig = (value: number | null | undefined, kind: SourceKind, unit: Unit, note?: string): Figure =>
  value === null || value === undefined || !Number.isFinite(value) ? unavailable(unit, note) : { value, kind, unit, note };

export type PlanId = "free" | "pro" | "team" | "enterprise" | "platform";
export type QuotaKey =
  | "db_size"
  | "storage"
  | "egress"
  | "cached_egress"
  | "mau"
  | "function_invocations"
  | "realtime_messages"
  | "realtime_peak_connections";

const GB = 1024 ** 3;
const MB = 1024 ** 2;

/**
 * Included quotas and overage prices as published on https://supabase.com/pricing
 * (checked 2026-12-06). Supabase does not expose these through its API, so they are
 * shown as "published" and must be re-checked when Supabase changes its pricing.
 */
export const PRICING_CHECKED = "2026-12-06";
export const PRICING_URL = "https://supabase.com/pricing";

export const PLAN_MONTHLY_USD: Record<"free" | "pro" | "team", number> = { free: 0, pro: 25, team: 599 };

export const PLAN_QUOTAS: Record<"free" | "pro" | "team", Record<QuotaKey, number>> = {
  free: {
    db_size: 500 * MB,
    storage: 1 * GB,
    egress: 5 * GB,
    cached_egress: 5 * GB,
    mau: 50_000,
    function_invocations: 500_000,
    realtime_messages: 2_000_000,
    realtime_peak_connections: 200,
  },
  pro: {
    db_size: 8 * GB,
    storage: 100 * GB,
    egress: 250 * GB,
    cached_egress: 250 * GB,
    mau: 100_000,
    function_invocations: 2_000_000,
    realtime_messages: 5_000_000,
    realtime_peak_connections: 500,
  },
  team: {
    db_size: 8 * GB,
    storage: 100 * GB,
    egress: 250 * GB,
    cached_egress: 250 * GB,
    mau: 100_000,
    function_invocations: 2_000_000,
    realtime_messages: 5_000_000,
    realtime_peak_connections: 500,
  },
};

/** Price per unit of usage above the quota (Pro and Team; the Free plan has no overage, it is limited). */
export const OVERAGE_USD: Record<QuotaKey, { per: number; usd: number }> = {
  db_size: { per: GB, usd: 0.125 },
  storage: { per: GB, usd: 0.0213 },
  egress: { per: GB, usd: 0.09 },
  cached_egress: { per: GB, usd: 0.03 },
  mau: { per: 1, usd: 0.00325 },
  function_invocations: { per: 1_000_000, usd: 2 },
  realtime_messages: { per: 1_000_000, usd: 2.5 },
  realtime_peak_connections: { per: 1_000, usd: 10 },
};

export const QUOTA_UNIT: Record<QuotaKey, Unit> = {
  db_size: "bytes",
  storage: "bytes",
  egress: "bytes",
  cached_egress: "bytes",
  mau: "count",
  function_invocations: "count",
  realtime_messages: "count",
  realtime_peak_connections: "count",
};

/** Whether usage accumulates over the billing cycle (sum) or is a level at a point in time (gauge). */
export const QUOTA_SHAPE: Record<QuotaKey, "sum" | "gauge"> = {
  db_size: "gauge",
  storage: "gauge",
  egress: "sum",
  cached_egress: "sum",
  mau: "sum",
  function_invocations: "sum",
  realtime_messages: "sum",
  realtime_peak_connections: "gauge",
};

/** Daily history metric that feeds each quota's forecast. */
export const QUOTA_HISTORY_METRIC: Partial<Record<QuotaKey, string>> = {
  db_size: "db_size_bytes",
  storage: "storage_bytes",
  egress: "egress_bytes",
  cached_egress: "cached_egress_bytes",
  function_invocations: "function_invocations",
};

// -----------------------------------------------------------------------------
// Billing cycle
// -----------------------------------------------------------------------------
const DAY = 86_400_000;

export type Cycle = { start: string; end: string; kind: "manual" | "calendar" };

/** Cycle containing `now` (UTC). cycleDay is the day of month the cycle resets; null = calendar month. */
export function cycleBounds(now: Date, cycleDay: number | null): Cycle {
  const d = cycleDay && cycleDay >= 1 && cycleDay <= 28 ? cycleDay : 1;
  const y = now.getUTCFullYear();
  const m = now.getUTCMonth();
  let start = new Date(Date.UTC(y, m, d));
  if (start.getTime() > now.getTime()) start = new Date(Date.UTC(y, m - 1, d));
  const end = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, d));
  return { start: start.toISOString(), end: end.toISOString(), kind: cycleDay ? "manual" : "calendar" };
}

// -----------------------------------------------------------------------------
// Facts: what the Edge Function collected (raw, each part may be missing)
// -----------------------------------------------------------------------------
export type DailyPoint = { day: string; value: number };

export type Facts = {
  fetched_at: string;
  project: { ref: string; name?: string; region?: string; status?: string; org_slug?: string; db_version?: string };
  config: { management_token: boolean; metrics: "management" | "privileged" | "none" };
  errors: { source: string; status?: number; message: string }[];
  plan: PlanId | null;
  entitlements: Record<string, { enabled: boolean; value?: number; unlimited?: boolean; unit?: string }> | null;
  addons: {
    selected: { type: string; name: string; price?: string }[];
    available: { type: string; name: string; price?: string }[];
  } | null;
  backups: {
    pitr_enabled: boolean;
    walg_enabled: boolean;
    items: { status: string; inserted_at: string; physical: boolean }[];
  } | null;
  db: DbStats | null; // admin_supabase_db_stats() result
  metrics: {
    cpu_total_seconds: number | null;
    cpu_idle_seconds: number | null;
    cpu_count: number | null;
    load1: number | null;
    mem_total: number | null;
    mem_available: number | null;
    disk_size: number | null;
    disk_avail: number | null;
    cpu_percent: number | null; // from the previous scrape, when there is one
  } | null;
  api_counts: { timestamp: string; rest: number; auth: number; storage: number; realtime: number }[] | null;
  logs: {
    today: LogWindow | null;
    yesterday: LogWindow | null;
    sources_24h: { source: string; count: number }[] | null;
  } | null;
  functions: { slug: string; name: string; status: string; version: number; updated_at?: number | string }[] | null;
};

/** Shape of public.admin_supabase_db_stats(). Parts may be missing. */
export type DbStats = {
  generated_at: string;
  cycle_start: string;
  gauges: Partial<Record<"db_size_bytes" | "auth_users" | "storage_bytes" | "storage_objects", number>>;
  database: {
    version: string;
    max_connections: number;
    connections: Record<string, number>;
    cache_hit_ratio: number | null;
    xact_commit: number | null;
    xact_rollback: number | null;
    deadlocks: number | null;
    stats_reset: string | null;
    largest_tables: { name: string; bytes: number; rows_estimate: number }[];
    top_queries?: { query: string; calls: number; total_ms: number; mean_ms: number; rows: number }[];
  };
  auth: {
    total_users: number;
    confirmed_users: number;
    signups_cycle: number;
    signups_30d: DailyPoint[];
    mau_calculated?: number;
  };
  storage?: {
    buckets: { id: string; public: boolean; file_size_limit: number | null; objects: number; bytes: number }[];
    largest_files: { bucket: string; name: string; bytes: number; created_at: string }[];
  };
};

export type LogWindow = {
  requests: number;
  bytes: number;
  cached_bytes: number;
  fn_invocations: number;
  fn_errors: number;
  fn_avg_ms: number | null;
  errors_5xx: number;
  logins: number;
  signups: number;
  auth_errors: number;
  realtime_events: number;
  log_events: number;
};

export type Settings = {
  alerts_enabled: boolean;
  thresholds: number[];
  billing_cycle_day: number | null;
  plan_override: "free" | "pro" | "team" | null;
};

export const DEFAULT_SETTINGS: Settings = {
  alerts_enabled: true,
  thresholds: [70, 85, 95, 100],
  billing_cycle_day: null,
  plan_override: null,
};

// -----------------------------------------------------------------------------
// Report: what the page shows
// -----------------------------------------------------------------------------
export type Resource = {
  key: QuotaKey;
  used: Figure;
  quota: Figure;
  percent: number | null;
  projected: Figure; // end-of-cycle usage (sum) or level at cycle end (gauge)
  daysToExhaustion: number | null;
  overage: Figure; // estimated USD above the quota at cycle end
};

export type Alert = { key: QuotaKey; percent: number; threshold: number };

export type Recommendation = { code: string; key?: QuotaKey };

export type Report = {
  plan: { value: PlanId | null; kind: SourceKind };
  cycle: Cycle & { elapsedDays: number; totalDays: number };
  resources: Resource[];
  alerts: Alert[];
  estimatedExtraUsd: Figure;
  recommendations: Recommendation[];
};

function sumHistory(history: DailyPoint[], fromIso: string): { total: number; days: number } {
  const from = fromIso.slice(0, 10);
  const pts = history.filter((p) => p.day >= from);
  return { total: pts.reduce((a, p) => a + p.value, 0), days: pts.length };
}

/** Least-squares slope (units per day) of the last `n` points; null when there is too little data. */
export function dailySlope(history: DailyPoint[], n = 30): number | null {
  const pts = [...history].sort((a, b) => a.day.localeCompare(b.day)).slice(-n);
  if (pts.length < 3) return null;
  const xs = pts.map((p) => Date.parse(`${p.day}T00:00:00Z`) / DAY);
  const ys = pts.map((p) => p.value);
  const mx = xs.reduce((a, b) => a + b, 0) / xs.length;
  const my = ys.reduce((a, b) => a + b, 0) / ys.length;
  let num = 0;
  let den = 0;
  for (let i = 0; i < xs.length; i++) {
    num += (xs[i] - mx) * (ys[i] - my);
    den += (xs[i] - mx) ** 2;
  }
  return den === 0 ? null : num / den;
}

/** Usage for each quota, from facts plus daily history (metric -> points). */
export function currentUsage(
  facts: Facts,
  history: Record<string, DailyPoint[]>,
  cycle: Cycle,
): Record<QuotaKey, Figure> {
  const g = facts.db?.gauges ?? {};
  const egress = sumHistory(history.egress_bytes ?? [], cycle.start);
  const cached = sumHistory(history.cached_egress_bytes ?? [], cycle.start);
  const fn = sumHistory(history.function_invocations ?? [], cycle.start);
  const partial = "From request logs on the days the page synced; content-length is not sent on every response.";
  return {
    db_size: fig(num(g.db_size_bytes), "live", "bytes"),
    storage: fig(num(g.storage_bytes), "live", "bytes"),
    egress: egress.days ? fig(egress.total, "estimated", "bytes", partial) : unavailable("bytes"),
    cached_egress: cached.days ? fig(cached.total, "estimated", "bytes", partial) : unavailable("bytes"),
    mau: fig(num(facts.db?.auth?.mau_calculated), "calculated", "count",
      "Users who signed in this cycle. Supabase also counts token refreshes, so its figure can be higher."),
    function_invocations: fn.days ? fig(fn.total, "estimated", "count", partial) : unavailable("count"),
    realtime_messages: unavailable("count", "Not exposed by the public Supabase APIs. See the Usage page."),
    realtime_peak_connections: unavailable("count", "Not exposed by the public Supabase APIs. See the Usage page."),
  };
}

function num(v: unknown): number | null {
  const n = typeof v === "string" ? Number(v) : typeof v === "number" ? v : NaN;
  return Number.isFinite(n) ? n : null;
}

export function buildReport(
  facts: Facts,
  settings: Settings,
  history: Record<string, DailyPoint[]>,
  now: Date = new Date(),
): Report {
  const cycle = cycleBounds(now, settings.billing_cycle_day);
  const totalDays = Math.round((Date.parse(cycle.end) - Date.parse(cycle.start)) / DAY);
  const elapsedDays = Math.max((now.getTime() - Date.parse(cycle.start)) / DAY, 1 / 24);

  const plan: Report["plan"] = facts.plan
    ? { value: facts.plan, kind: "live" }
    : settings.plan_override
      ? { value: settings.plan_override, kind: "manual" }
      : { value: null, kind: "unavailable" };
  const quotas = plan.value && plan.value in PLAN_QUOTAS ? PLAN_QUOTAS[plan.value as "free" | "pro" | "team"] : null;
  const usage = currentUsage(facts, history, cycle);
  const realtimeLimit = facts.entitlements?.["realtime.max_concurrent_users"];

  const resources: Resource[] = (Object.keys(usage) as QuotaKey[]).map((key) => {
    const used = usage[key];
    const unit = QUOTA_UNIT[key];
    let quota: Figure = quotas ? fig(quotas[key], "published", unit) : unavailable(unit);
    if (key === "realtime_peak_connections" && realtimeLimit && !realtimeLimit.unlimited && realtimeLimit.value) {
      quota = fig(realtimeLimit.value, "live", unit, "Entitlement from the Management API");
    }
    const percent = used.value !== null && quota.value ? (100 * used.value) / quota.value : null;

    let projected: Figure = unavailable(unit);
    let daysToExhaustion: number | null = null;
    if (used.value !== null) {
      if (QUOTA_SHAPE[key] === "sum") {
        const rate = used.value / elapsedDays;
        projected = fig(rate * totalDays, "estimated", unit);
        if (quota.value && rate > 0) daysToExhaustion = Math.max((quota.value - used.value) / rate, 0);
      } else {
        const metric = QUOTA_HISTORY_METRIC[key];
        const slope = metric ? dailySlope(history[metric] ?? []) : null;
        if (slope !== null) {
          const remaining = (Date.parse(cycle.end) - now.getTime()) / DAY;
          projected = fig(Math.max(used.value + slope * remaining, 0), "estimated", unit);
          if (quota.value && slope > 0) daysToExhaustion = Math.max((quota.value - used.value) / slope, 0);
        }
      }
    }

    let overage: Figure = unavailable("usd");
    if (plan.value === "free" && quota.value !== null) overage = fig(0, "estimated", "usd", "Free plan: usage is limited, not billed");
    else if ((plan.value === "pro" || plan.value === "team") && quota.value !== null && projected.value !== null) {
      const over = Math.max(projected.value - quota.value, 0);
      overage = fig((over / OVERAGE_USD[key].per) * OVERAGE_USD[key].usd, "estimated", "usd");
    }
    return { key, used, quota, percent, projected, daysToExhaustion, overage };
  });

  const alerts = settings.alerts_enabled ? buildAlerts(resources, settings.thresholds) : [];
  const priced = resources.filter((r) => r.overage.value !== null);
  const estimatedExtraUsd = priced.length
    ? fig(priced.reduce((a, r) => a + (r.overage.value ?? 0), 0), "estimated", "usd",
      "Projected usage above the included quotas, at published prices. Compute and add-ons are not included.")
    : unavailable("usd");

  return {
    plan,
    cycle: { ...cycle, elapsedDays, totalDays },
    resources,
    alerts,
    estimatedExtraUsd,
    recommendations: recommend(plan.value, resources, facts),
  };
}

export function buildAlerts(resources: Resource[], thresholds: number[]): Alert[] {
  const sorted = [...thresholds].sort((a, b) => b - a);
  const out: Alert[] = [];
  for (const r of resources) {
    if (r.percent === null) continue;
    const hit = sorted.find((t) => r.percent! >= t);
    if (hit !== undefined) out.push({ key: r.key, percent: r.percent, threshold: hit });
  }
  return out.sort((a, b) => b.percent - a.percent);
}

function recommend(plan: PlanId | null, resources: Resource[], facts: Facts): Recommendation[] {
  const out: Recommendation[] = [];
  if (!facts.config.management_token) out.push({ code: "setToken" });
  if (!plan) out.push({ code: "setPlan" });
  for (const r of resources) {
    const pct = r.percent ?? 0;
    const projectedPct = r.projected.value !== null && r.quota.value ? (100 * r.projected.value) / r.quota.value : 0;
    if (pct >= 85 || projectedPct >= 100) {
      if (plan === "free") out.push({ code: "upgradePro", key: r.key });
      else if (r.key === "db_size") out.push({ code: "diskAddon", key: r.key });
      else out.push({ code: "reviewUsage", key: r.key });
    }
  }
  if (plan === "free") out.push({ code: "freeBackups" });
  const cpu = facts.metrics?.cpu_percent ?? null;
  const memUsed = facts.metrics?.mem_total && facts.metrics.mem_available !== null
    ? 100 * (1 - facts.metrics.mem_available / facts.metrics.mem_total)
    : null;
  if ((cpu !== null && cpu >= 80) || (memUsed !== null && memUsed >= 90)) out.push({ code: "compute" });
  // Deduplicate by code+key.
  const seen = new Set<string>();
  return out.filter((r) => {
    const id = `${r.code}:${r.key ?? ""}`;
    if (seen.has(id)) return false;
    seen.add(id);
    return true;
  });
}

// -----------------------------------------------------------------------------
/** Parses "70, 85, 95, 100" into sorted unique integers 1-100; null when invalid. */
export function parseThresholds(text: string): number[] | null {
  const parts = text.split(/[,،\s]+/).filter(Boolean);
  if (parts.length < 1 || parts.length > 6) return null;
  const nums = parts.map((p) => Number(p));
  if (nums.some((n) => !Number.isInteger(n) || n < 1 || n > 100)) return null;
  return [...new Set(nums)].sort((a, b) => a - b);
}

// -----------------------------------------------------------------------------
// Prometheus text format (Metrics API)
// -----------------------------------------------------------------------------
export type Sample = { name: string; labels: Record<string, string>; value: number };

export function parsePrometheus(text: string): Sample[] {
  const out: Sample[] = [];
  for (const line of text.split("\n")) {
    if (!line || line.startsWith("#")) continue;
    const m = /^([a-zA-Z_:][a-zA-Z0-9_:]*)(\{([^}]*)\})?\s+(\S+)/.exec(line);
    if (!m) continue;
    const labels: Record<string, string> = {};
    if (m[3]) {
      for (const lm of m[3].matchAll(/([a-zA-Z_][a-zA-Z0-9_]*)="((?:[^"\\]|\\.)*)"/g)) labels[lm[1]] = lm[2];
    }
    const value = Number(m[4]);
    if (Number.isFinite(value)) out.push({ name: m[1], labels, value });
  }
  return out;
}

export function summarizeMetrics(samples: Sample[]): NonNullable<Facts["metrics"]> {
  const pick = (name: string, filter?: (l: Record<string, string>) => boolean) =>
    samples.filter((s) => s.name === name && (!filter || filter(s.labels)));
  const sum = (xs: Sample[]) => (xs.length ? xs.reduce((a, s) => a + s.value, 0) : null);
  const first = (xs: Sample[]) => (xs.length ? xs[0].value : null);
  const cpu = pick("node_cpu_seconds_total");
  const disk = (name: string) =>
    first(pick(name, (l) => l.mountpoint === "/data")) ?? first(pick(name, (l) => l.mountpoint === "/"));
  return {
    cpu_total_seconds: sum(cpu),
    cpu_idle_seconds: sum(cpu.filter((s) => s.labels.mode === "idle")),
    cpu_count: cpu.length ? new Set(cpu.map((s) => s.labels.cpu)).size : null,
    load1: first(pick("node_load1")),
    mem_total: first(pick("node_memory_MemTotal_bytes")),
    mem_available: first(pick("node_memory_MemAvailable_bytes")),
    disk_size: disk("node_filesystem_size_bytes"),
    disk_avail: disk("node_filesystem_avail_bytes"),
    cpu_percent: null,
  };
}

/** CPU busy % between two scrapes of node_cpu_seconds_total. */
export function cpuPercent(
  prev: { cpu_total_seconds: number | null; cpu_idle_seconds: number | null } | null | undefined,
  cur: { cpu_total_seconds: number | null; cpu_idle_seconds: number | null },
): number | null {
  if (!prev || prev.cpu_total_seconds === null || prev.cpu_idle_seconds === null) return null;
  if (cur.cpu_total_seconds === null || cur.cpu_idle_seconds === null) return null;
  const total = cur.cpu_total_seconds - prev.cpu_total_seconds;
  const idle = cur.cpu_idle_seconds - prev.cpu_idle_seconds;
  if (total <= 0 || idle < 0) return null;
  return Math.min(Math.max(100 * (1 - idle / total), 0), 100);
}
