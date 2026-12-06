// Supabase Control Center data source (Admin > Site settings > SUPABASE).
//
// Runs server-side only. The browser sends the signed-in admin's JWT; this function
// checks the admin role through the database, then reads usage from:
//   - Postgres (admin_supabase_db_stats RPC, the caller's JWT, no service key needed)
//   - the Supabase Management API   (SUPABASE_MANAGEMENT_TOKEN)
//   - the Metrics API, Prometheus   (Management API, or SUPABASE_METRICS_SECRET fallback)
// Tokens never leave this function: responses carry only the figures fetched.
//
// Caching / rate limiting: the last sync is stored in supabase_usage_snapshots. A call
// within CACHE_SECONDS returns it; a forced refresh is allowed once per MIN_FORCE_SECONDS.
//
// Secrets: SUPABASE_MANAGEMENT_TOKEN (recommended), SUPABASE_METRICS_SECRET (optional,
// an sb_secret_ key), ALLOWED_ORIGIN. SUPABASE_URL / SUPABASE_ANON_KEY are provided by Supabase.
import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2.120.0";
import { corsHeaders, json, ok, originAllowed } from "../_shared/cors.ts";
import {
  buildReport,
  cpuPercent,
  cycleBounds,
  DEFAULT_SETTINGS,
  parsePrometheus,
  summarizeMetrics,
  type DailyPoint,
  type DbStats,
  type Facts,
  type LogWindow,
  type PlanId,
  type Settings,
} from "../_shared/usage-model.ts";

const CACHE_SECONDS = 300;
const MIN_FORCE_SECONDS = 60;
const SNAPSHOT_KEEP_DAYS = 30;
const API = "https://api.supabase.com";
const TIMEOUT_MS = 9000;

const LOG_WINDOW_SQL = `select
  countIf(source = 'edge_logs') as requests,
  sumIf(toInt64OrZero(log_attributes['response.headers.content_length']), source = 'edge_logs') as bytes,
  sumIf(toInt64OrZero(log_attributes['response.headers.content_length']), source = 'edge_logs' and log_attributes['response.headers.cf_cache_status'] = 'HIT') as cached_bytes,
  countIf(source = 'edge_logs' and startsWith(log_attributes['request.path'], '/functions/v1/')) as fn_invocations,
  countIf(source = 'edge_logs' and startsWith(log_attributes['request.path'], '/functions/v1/') and toInt32OrZero(log_attributes['response.status_code']) >= 500) as fn_errors,
  avgIf(toFloat64OrZero(log_attributes['response.origin_time']), source = 'edge_logs' and startsWith(log_attributes['request.path'], '/functions/v1/')) as fn_avg_ms,
  countIf(source = 'edge_logs' and toInt32OrZero(log_attributes['response.status_code']) >= 500) as errors_5xx,
  countIf(source = 'auth_logs' and log_attributes['action'] = 'login') as logins,
  countIf(source = 'auth_logs' and log_attributes['auth_event.action'] = 'user_signedup') as signups,
  countIf(source = 'auth_logs' and (toInt32OrZero(log_attributes['status']) >= 400 or log_attributes['level'] = 'error')) as auth_errors,
  countIf(source = 'realtime_logs') as realtime_events,
  count() as log_events
from logs`;
const LOG_SOURCES_SQL = "select source, count() as count from logs group by source order by count desc";

type Errors = Facts["errors"];

class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

async function mgmt<T>(token: string, path: string, as: "json" | "text" = "json"): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    headers: { Authorization: `Bearer ${token}`, Accept: as === "json" ? "application/json" : "text/plain" },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) {
    await res.body?.cancel();
    const msg = res.status === 401 ? "token rejected" : res.status === 403 ? "missing permission" :
      res.status === 429 ? "rate limited by Supabase" : "request failed";
    throw new HttpError(res.status, msg);
  }
  return (as === "json" ? await res.json() : await res.text()) as T;
}

/** Runs a step; on failure records the source and status (never a token or response body). */
async function step<T>(errors: Errors, source: string, fn: () => Promise<T>): Promise<T | null> {
  try {
    return await fn();
  } catch (e) {
    errors.push({
      source,
      status: e instanceof HttpError ? e.status : undefined,
      message: e instanceof HttpError ? e.message : e instanceof Error && e.name === "TimeoutError" ? "timed out" : "failed",
    });
    return null;
  }
}

const n = (v: unknown) => (typeof v === "number" ? v : Number(v ?? 0)) || 0;

function toLogWindow(row: Record<string, unknown> | undefined): LogWindow | null {
  if (!row) return null;
  return {
    requests: n(row.requests),
    bytes: n(row.bytes),
    cached_bytes: n(row.cached_bytes),
    fn_invocations: n(row.fn_invocations),
    fn_errors: n(row.fn_errors),
    fn_avg_ms: row.fn_avg_ms === null || row.fn_avg_ms === undefined ? null : n(row.fn_avg_ms),
    errors_5xx: n(row.errors_5xx),
    logins: n(row.logins),
    signups: n(row.signups),
    auth_errors: n(row.auth_errors),
    realtime_events: n(row.realtime_events),
    log_events: n(row.log_events),
  };
}

function priceText(p: { amount?: number; interval?: string; description?: string } | undefined) {
  if (!p) return undefined;
  if (typeof p.amount === "number") return `$${p.amount}${p.interval ? ` / ${p.interval}` : ""}`;
  return p.description;
}

async function collect(
  supabase: SupabaseClient,
  db: DbStats,
  prevMetrics: Facts["metrics"] | null,
  yesterdayFinal: boolean,
): Promise<Facts> {
  const url = new URL(Deno.env.get("SUPABASE_URL")!);
  const ref = url.hostname.split(".")[0];
  const token = Deno.env.get("SUPABASE_MANAGEMENT_TOKEN") ?? "";
  const metricsSecret = Deno.env.get("SUPABASE_METRICS_SECRET") ?? "";
  const errors: Errors = [];
  const facts: Facts = {
    fetched_at: new Date().toISOString(),
    project: { ref, db_version: db.database?.version },
    config: { management_token: !!token, metrics: token ? "management" : metricsSecret ? "privileged" : "none" },
    errors,
    plan: null,
    entitlements: null,
    addons: null,
    backups: null,
    db,
    metrics: null,
    api_counts: null,
    logs: null,
    functions: null,
  };

  const now = new Date();
  const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const yesterday = new Date(today.getTime() - 86_400_000);
  const logs = (sql: string, start: Date, end: Date) =>
    mgmt<{ result?: Record<string, unknown>[]; error?: unknown }>(
      token,
      `/v1/projects/${ref}/analytics/endpoints/logs?${new URLSearchParams({
        sql,
        iso_timestamp_start: start.toISOString(),
        iso_timestamp_end: end.toISOString(),
      })}`,
    ).then((r) => {
      if (r.error) throw new HttpError(400, "log query rejected");
      return r.result ?? [];
    });

  const scrapeMetrics = async () => {
    let text: string;
    if (token) text = await mgmt<string>(token, `/v1/projects/${ref}/analytics/endpoints/metrics`, "text");
    else {
      const res = await fetch(`${url.origin}/customer/v1/privileged/metrics`, {
        headers: { Authorization: `Basic ${btoa(`service_role:${metricsSecret}`)}` },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (!res.ok) {
        await res.body?.cancel();
        throw new HttpError(res.status, res.status === 401 ? "secret rejected" : "request failed");
      }
      text = await res.text();
    }
    const m = summarizeMetrics(parsePrometheus(text));
    m.cpu_percent = cpuPercent(prevMetrics, m);
    return m;
  };

  if (!token) {
    errors.push({ source: "management", message: "SUPABASE_MANAGEMENT_TOKEN is not set" });
    if (metricsSecret) facts.metrics = await step(errors, "metrics", scrapeMetrics);
    return facts;
  }

  const project = await step(errors, "project", () =>
    mgmt<{ name?: string; region?: string; status?: string; organization_id?: string; organization_slug?: string }>(
      token, `/v1/projects/${ref}`));
  const slug = project?.organization_slug ?? project?.organization_id;
  facts.project = { ...facts.project, name: project?.name, region: project?.region, status: project?.status, org_slug: slug };

  const [org, ent, addons, backups, fns, counts, logToday, logYesterday, sources, metrics] = await Promise.all([
    slug ? step(errors, "organization", () => mgmt<{ plan?: PlanId }>(token, `/v1/organizations/${slug}`)) : null,
    slug
      ? step(errors, "entitlements", () =>
        mgmt<{ entitlements: { feature: { key: string }; hasAccess: boolean; config: Record<string, unknown> }[] }>(
          token, `/v1/organizations/${slug}/entitlements`))
      : null,
    step(errors, "addons", () =>
      mgmt<{
        selected_addons?: { type: string; variant?: { name?: string; price?: { amount?: number; interval?: string; description?: string } } }[];
        available_addons?: { type: string; name?: string; variants?: { name?: string; price?: { amount?: number; interval?: string; description?: string } }[] }[];
      }>(token, `/v1/projects/${ref}/billing/addons`)),
    step(errors, "backups", () =>
      mgmt<{ pitr_enabled?: boolean; walg_enabled?: boolean; backups?: { status: string; inserted_at: string; is_physical_backup: boolean }[] }>(
        token, `/v1/projects/${ref}/database/backups`)),
    step(errors, "functions", () =>
      mgmt<{ slug: string; name: string; status: string; version: number; updated_at?: number }[]>(token, `/v1/projects/${ref}/functions`)),
    step(errors, "api_counts", () =>
      mgmt<{ result?: Record<string, unknown>[] }>(token, `/v1/projects/${ref}/analytics/endpoints/usage.api-counts?interval=7day`)),
    step(errors, "logs_today", () => logs(LOG_WINDOW_SQL, today, now)),
    // Yesterday's window is final once saved after midnight: skip it to keep log scans small
    // (Supabase bills log queries by GB scanned beyond the plan quota).
    yesterdayFinal ? null : step(errors, "logs_yesterday", () => logs(LOG_WINDOW_SQL, yesterday, today)),
    step(errors, "logs_sources", () => logs(LOG_SOURCES_SQL, new Date(now.getTime() - 86_400_000), now)),
    step(errors, "metrics", scrapeMetrics),
  ]);

  facts.plan = org?.plan ?? null;
  if (ent) {
    facts.entitlements = Object.fromEntries(ent.entitlements.map((e) => [e.feature.key, {
      enabled: e.hasAccess && e.config.enabled !== false,
      value: typeof e.config.value === "number" ? e.config.value : undefined,
      unlimited: typeof e.config.unlimited === "boolean" ? e.config.unlimited : undefined,
      unit: typeof e.config.unit === "string" ? e.config.unit : undefined,
    }]));
  }
  if (addons) {
    facts.addons = {
      selected: (addons.selected_addons ?? []).map((a) => ({ type: a.type, name: a.variant?.name ?? a.type, price: priceText(a.variant?.price) })),
      available: (addons.available_addons ?? []).flatMap((a) =>
        (a.variants ?? []).map((v) => ({ type: a.type, name: v.name ?? a.name ?? a.type, price: priceText(v.price) }))),
    };
  }
  if (backups) {
    facts.backups = {
      pitr_enabled: !!backups.pitr_enabled,
      walg_enabled: !!backups.walg_enabled,
      items: (backups.backups ?? []).map((b) => ({ status: b.status, inserted_at: b.inserted_at, physical: b.is_physical_backup })),
    };
  }
  if (fns) facts.functions = fns.map((f) => ({ slug: f.slug, name: f.name, status: f.status, version: f.version, updated_at: f.updated_at }));
  if (counts) {
    facts.api_counts = (counts.result ?? []).map((r) => ({
      timestamp: String(r.timestamp),
      rest: n(r.total_rest_requests),
      auth: n(r.total_auth_requests),
      storage: n(r.total_storage_requests),
      realtime: n(r.total_realtime_requests),
    }));
  }
  if (logToday || logYesterday || sources) {
    facts.logs = {
      today: toLogWindow(logToday?.[0]),
      yesterday: toLogWindow(logYesterday?.[0]),
      sources_24h: sources ? sources.map((s) => ({ source: String(s.source), count: n(s.count) })) : null,
    };
  }
  facts.metrics = metrics;
  return facts;
}

type DailyRow = { day: string; metric: string; value: number; kind: "live" | "calculated" | "estimated" };

function dailyRows(f: Facts): DailyRow[] {
  const rows: DailyRow[] = [];
  const day = f.fetched_at.slice(0, 10);
  const add = (d: string, metric: string, value: number | null | undefined, kind: DailyRow["kind"]) => {
    if (value !== null && value !== undefined && Number.isFinite(value) && value >= 0) rows.push({ day: d, metric, value, kind });
  };
  const g = f.db?.gauges ?? {};
  add(day, "db_size_bytes", g.db_size_bytes, "live");
  add(day, "storage_bytes", g.storage_bytes, "live");
  add(day, "storage_objects", g.storage_objects, "live");
  add(day, "auth_users", g.auth_users, "live");
  add(day, "mau_calculated", f.db?.auth?.mau_calculated, "calculated");
  if (f.metrics?.disk_size && f.metrics.disk_avail !== null) add(day, "disk_used_bytes", f.metrics.disk_size - f.metrics.disk_avail, "live");
  const win = (d: string, w: LogWindow | null | undefined) => {
    if (!w) return;
    add(d, "egress_bytes", w.bytes, "estimated");
    add(d, "cached_egress_bytes", w.cached_bytes, "estimated");
    add(d, "function_invocations", w.fn_invocations, "estimated");
    add(d, "function_errors", w.fn_errors, "live");
    add(d, "edge_requests", w.requests, "live");
    add(d, "auth_logins", w.logins, "live");
    add(d, "auth_signups_logged", w.signups, "live");
    add(d, "auth_errors", w.auth_errors, "live");
    add(d, "log_events", w.log_events, "live");
  };
  win(day, f.logs?.today);
  const y = new Date(Date.parse(`${day}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10);
  win(y, f.logs?.yesterday);
  if (f.api_counts) {
    const byDay = new Map<string, { rest: number; auth: number; storage: number; realtime: number }>();
    for (const c of f.api_counts) {
      const d = c.timestamp.slice(0, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) continue;
      const cur = byDay.get(d) ?? { rest: 0, auth: 0, storage: 0, realtime: 0 };
      cur.rest += c.rest;
      cur.auth += c.auth;
      cur.storage += c.storage;
      cur.realtime += c.realtime;
      byDay.set(d, cur);
    }
    for (const [d, c] of byDay) {
      add(d, "api_rest_requests", c.rest, "live");
      add(d, "api_auth_requests", c.auth, "live");
      add(d, "api_storage_requests", c.storage, "live");
      add(d, "api_realtime_requests", c.realtime, "live");
    }
  }
  return rows;
}

async function loadHistory(supabase: SupabaseClient): Promise<Record<string, DailyPoint[]>> {
  const since = new Date(Date.now() - 120 * 86_400_000).toISOString().slice(0, 10);
  const { data } = await supabase
    .from("supabase_usage_daily")
    .select("day, metric, value")
    .gte("day", since)
    .order("day")
    .limit(5000);
  const out: Record<string, DailyPoint[]> = {};
  for (const r of data ?? []) (out[r.metric] ??= []).push({ day: r.day, value: Number(r.value) });
  return out;
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders(request) });
  if (request.method !== "POST") return json(request, 405, "notAllowed");
  if (!originAllowed(request)) return json(request, 403, "notAllowed");

  const auth = request.headers.get("Authorization");
  if (!auth) return json(request, 401, "signIn");
  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: auth } },
    auth: { persistSession: false },
  });

  let force = false;
  try {
    const body = (await request.json()) as { force?: unknown };
    force = body?.force === true;
  } catch {
    // empty body: a normal (cached) read
  }

  const { data: settingsRow, error: settingsError } = await supabase
    .from("supabase_monitor_settings")
    .select("alerts_enabled, thresholds, billing_cycle_day, plan_override")
    .maybeSingle();
  // RLS returns no row to anyone who is not an admin.
  if (settingsError) return json(request, 500, "generic");
  if (!settingsRow) return json(request, 403, "notAllowed");
  const settings: Settings = { ...DEFAULT_SETTINGS, ...settingsRow };

  const { data: last } = await supabase
    .from("supabase_usage_snapshots")
    .select("created_at, payload")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  const ageSeconds = last ? (Date.now() - Date.parse(last.created_at)) / 1000 : Infinity;
  if (last && (ageSeconds < (force ? MIN_FORCE_SECONDS : CACHE_SECONDS))) {
    return ok(request, {
      facts: last.payload,
      synced_at: last.created_at,
      cached: true,
      rate_limited: force,
      next_refresh_seconds: Math.ceil((force ? MIN_FORCE_SECONDS : CACHE_SECONDS) - ageSeconds),
    });
  }

  const cycleStart = cycleBounds(new Date(), settings.billing_cycle_day).start;
  const { data: db, error: dbError } = await supabase.rpc("admin_supabase_db_stats", { p_cycle_start: cycleStart });
  if (dbError) return json(request, dbError.code === "42501" ? 403 : 500, dbError.code === "42501" ? "notAllowed" : "generic");

  const todayStart = `${new Date().toISOString().slice(0, 10)}T00:00:00Z`;
  const yesterdayDay = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);
  const { data: yRow } = await supabase
    .from("supabase_usage_daily")
    .select("updated_at")
    .eq("day", yesterdayDay)
    .eq("metric", "log_events")
    .maybeSingle();
  const yesterdayFinal = !!yRow && Date.parse(yRow.updated_at) >= Date.parse(todayStart);

  const facts = await collect(supabase, db as DbStats, (last?.payload as Facts | undefined)?.metrics ?? null, yesterdayFinal);
  if (yesterdayFinal && facts.logs) {
    // Rebuild yesterday's figures from the saved history instead of scanning the logs again.
    const { data: yRows } = await supabase.from("supabase_usage_daily").select("metric, value").eq("day", yesterdayDay);
    const v = (m: string) => Number(yRows?.find((r) => r.metric === m)?.value ?? 0);
    facts.logs.yesterday = {
      requests: v("edge_requests"),
      bytes: v("egress_bytes"),
      cached_bytes: v("cached_egress_bytes"),
      fn_invocations: v("function_invocations"),
      fn_errors: v("function_errors"),
      fn_avg_ms: null,
      errors_5xx: 0,
      logins: v("auth_logins"),
      signups: v("auth_signups_logged"),
      auth_errors: v("auth_errors"),
      realtime_events: 0,
      log_events: v("log_events"),
    };
  }

  const rows = dailyRows(facts);
  if (rows.length) {
    const { error } = await supabase
      .from("supabase_usage_daily")
      .upsert(rows.map((r) => ({ ...r, updated_at: new Date().toISOString() })), { onConflict: "day,metric" });
    if (error) facts.errors.push({ source: "history", message: "could not save daily history" });
  }

  const report = buildReport(facts, settings, await loadHistory(supabase));
  const { data: saved, error: saveError } = await supabase
    .from("supabase_usage_snapshots")
    .insert({ payload: facts, alerts: report.alerts })
    .select("created_at")
    .single();
  if (saveError) facts.errors.push({ source: "snapshot", message: "could not save the sync" });
  await supabase
    .from("supabase_usage_snapshots")
    .delete()
    .lt("created_at", new Date(Date.now() - SNAPSHOT_KEEP_DAYS * 86_400_000).toISOString());

  return ok(request, { facts, synced_at: saved?.created_at ?? facts.fetched_at, cached: false, rate_limited: false });
});
