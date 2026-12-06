"use client";

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Card } from "@/components/ui/card";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { publicEnv } from "@/lib/env";
import {
  buildReport,
  DEFAULT_SETTINGS,
  fetchUsage,
  fig,
  lastSnapshot,
  loadHistory,
  loadSettings,
  parseThresholds,
  PLAN_MONTHLY_USD,
  PLAN_QUOTAS,
  PRICING_CHECKED,
  PRICING_URL,
  saveSettings,
  unavailable,
  type DailyPoint,
  type Figure,
  type QuotaKey,
  type Resource,
  type Settings,
  type SourceKind,
  type UsageError,
  type UsageResponse,
} from "@/lib/admin/supabase-monitor";
import { BarChart, LineChart, Meter } from "./charts";

const REFRESH_MS = 5 * 60 * 1000;
const WATCHED_BUCKETS = ["exam-assets", "member-files", "course-files", "course-covers"];
const HISTORY_METRICS = [
  "egress_bytes",
  "cached_egress_bytes",
  "function_invocations",
  "edge_requests",
  "api_rest_requests",
  "api_auth_requests",
  "api_storage_requests",
  "api_realtime_requests",
  "auth_logins",
  "auth_errors",
  "log_events",
  "db_size_bytes",
  "storage_bytes",
  "disk_used_bytes",
  "auth_users",
  "mau_calculated",
] as const;
const GAUGE_METRICS = new Set(["db_size_bytes", "storage_bytes", "disk_used_bytes", "auth_users", "mau_calculated", "storage_objects"]);
const BYTE_METRICS = new Set(["egress_bytes", "cached_egress_bytes", "db_size_bytes", "storage_bytes", "disk_used_bytes"]);

// -----------------------------------------------------------------------------
// Formatting
// -----------------------------------------------------------------------------
function useFormat() {
  const locale = useLocale();
  const tag = locale === "ar" ? "ar-LY" : "en-GB";
  return useMemo(() => {
    const num = new Intl.NumberFormat(tag, { maximumFractionDigits: 0 });
    const dec = new Intl.NumberFormat(tag, { maximumFractionDigits: 1 });
    const usd = new Intl.NumberFormat(tag, { style: "currency", currency: "USD", maximumFractionDigits: 2 });
    const units = locale === "ar" ? ["بايت", "ك.ب", "م.ب", "ج.ب", "ت.ب"] : ["B", "KB", "MB", "GB", "TB"];
    const bytes = (n: number) => {
      let v = n;
      let i = 0;
      while (Math.abs(v) >= 1024 && i < units.length - 1) {
        v /= 1024;
        i++;
      }
      return `${(i === 0 ? num : dec).format(v)} ${units[i]}`;
    };
    const date = (iso: string) =>
      new Date(iso).toLocaleDateString(tag, { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
    const dateTime = (iso: string) =>
      new Date(iso).toLocaleString(tag, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
    const byUnit = (f: Figure) =>
      f.value === null
        ? null
        : f.unit === "bytes"
          ? bytes(f.value)
          : f.unit === "usd"
            ? usd.format(f.value)
            : f.unit === "percent"
              ? `${dec.format(f.value)}%`
              : f.unit === "number"
                ? new Intl.NumberFormat(tag, { maximumFractionDigits: 2 }).format(f.value)
                : num.format(f.value);
    return { locale, num, dec, usd, bytes, date, dateTime, byUnit };
  }, [locale, tag]);
}

const KIND_STYLES: Record<SourceKind, string> = {
  live: "bg-teal-light text-[#0B6466]",
  calculated: "bg-brand-light text-brand",
  estimated: "bg-gold-light text-gold-text",
  published: "bg-canvas text-brand-deep",
  manual: "bg-canvas text-muted",
  unavailable: "bg-canvas text-muted",
};

function Kind({ kind, note }: { kind: SourceKind; note?: string }) {
  const t = useTranslations("SupabaseCC.kinds");
  return (
    <span
      title={note}
      className={`inline-block whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-medium ${KIND_STYLES[kind]}`}
    >
      {t(kind)}
    </span>
  );
}

function Val({ f, big = false }: { f: Figure; big?: boolean }) {
  const fmt = useFormat();
  const text = fmt.byUnit(f);
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      {text !== null ? (
        <span className={big ? "text-2xl font-bold text-brand-deep" : "font-semibold text-brand-deep"}>{text}</span>
      ) : big ? (
        <span className="text-2xl font-bold text-muted">—</span>
      ) : null}
      <Kind kind={f.kind} note={f.note} />
    </span>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line py-2 text-sm last:border-b-0">
      <span className="text-muted">{label}</span>
      <span className="text-end">{children}</span>
    </div>
  );
}

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <Card aria-labelledby={`${id}-title`} className="space-y-4">
      <h2 id={`${id}-title`} className="text-lg font-bold text-brand">
        {title}
      </h2>
      {children}
    </Card>
  );
}

function MiniTable({ head, rows }: { head: string[]; rows: ReactNode[][] }) {
  return (
    <div className="overflow-x-auto rounded-lg border border-line">
      <table className="w-full min-w-[28rem] border-collapse text-sm">
        <thead>
          <tr className="text-muted">
            {head.map((h) => (
              <th key={h} className="border-b border-line px-3 py-2 text-start font-medium">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map((r, i) => (
            <tr key={i}>
              {r.map((c, j) => (
                <td key={j} className="px-3 py-2 align-top">
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// -----------------------------------------------------------------------------
// Main component
// -----------------------------------------------------------------------------
export function SupabaseControlCenter() {
  const t = useTranslations("SupabaseCC");
  const fmt = useFormat();
  const [resp, setResp] = useState<UsageResponse | null>(null);
  const [error, setError] = useState<UsageError | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [history, setHistory] = useState<Record<string, DailyPoint[]>>({});
  const [settingsLoads, setSettingsLoads] = useState(0);

  const sync = useCallback(
    async (force: boolean) => {
      setBusy(true);
      const result = await fetchUsage(force);
      if (result.data) {
        setResp(result.data);
        setError(null);
        setNotice(
          result.data.rate_limited
            ? t("rateLimited", { seconds: result.data.next_refresh_seconds ?? 60 })
            : null,
        );
        setHistory(await loadHistory());
      } else setError(result.error ?? "generic");
      setBusy(false);
    },
    [t],
  );

  useEffect(() => {
    let alive = true;
    (async () => {
      const [s, h, snap] = await Promise.all([loadSettings(), loadHistory(), lastSnapshot()]);
      if (!alive) return;
      setSettings(s);
      setSettingsLoads((n) => n + 1);
      setHistory(h);
      if (snap) setResp(snap);
      await sync(false);
    })();
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") void sync(false);
    }, REFRESH_MS);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [sync]);

  const facts = resp?.facts ?? null;
  const report = useMemo(() => (facts ? buildReport(facts, settings, history) : null), [facts, settings, history]);
  const ref = facts?.project.ref ?? new URL(publicEnv.NEXT_PUBLIC_SUPABASE_URL).hostname.split(".")[0];
  const org = facts?.project.org_slug ?? "_";
  const links = {
    billing: `https://supabase.com/dashboard/org/${org}/billing`,
    usage: `https://supabase.com/dashboard/org/${org}/usage?projectRef=${ref}`,
    settings: `https://supabase.com/dashboard/project/${ref}/settings/general`,
    computeDisk: `https://supabase.com/dashboard/project/${ref}/settings/compute-and-disk`,
    backupsPage: `https://supabase.com/dashboard/project/${ref}/database/backups/scheduled`,
    pricing: PRICING_URL,
  };
  const res = (k: QuotaKey) => report?.resources.find((r) => r.key === k);

  return (
    <div className="space-y-6">
      {/* Sync bar */}
      <Card className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1 text-sm">
          <p className="font-semibold text-brand-deep">
            {resp ? t("lastSync", { time: fmt.dateTime(resp.synced_at) }) : t("neverSynced")}
          </p>
          <p className="text-muted">{t("autoRefresh")}</p>
        </div>
        <Button onClick={() => void sync(true)} disabled={busy} aria-busy={busy}>
          {busy ? t("refreshing") : t("refresh")}
        </Button>
        <p className="w-full text-xs text-muted">{t("kindsHelp", { date: PRICING_CHECKED })}</p>
      </Card>

      {error ? <Alert tone="error">{t(`errors.${error}`)}</Alert> : null}
      {notice ? <Alert>{notice}</Alert> : null}

      {facts && (!facts.config.management_token || facts.errors.length > 0) ? (
        <Alert>
          <p className="font-semibold">{t("setup.title")}</p>
          {!facts.config.management_token ? <p className="mt-1">{t("setup.token")}</p> : null}
          {facts.config.metrics === "none" ? <p className="mt-1">{t("setup.metrics")}</p> : null}
          {facts.errors.filter((e) => e.source !== "management").length ? (
            <>
              <p className="mt-2">{t("setup.sourceErrors")}</p>
              <ul className="ms-5 list-disc">
                {facts.errors
                  .filter((e) => e.source !== "management")
                  .map((e) => (
                    <li key={e.source}>
                      {t.has(`sources.${e.source}`) ? t(`sources.${e.source}` as "sources.metrics") : e.source}:{" "}
                      {e.message}
                      {e.status ? ` (${e.status})` : ""}
                    </li>
                  ))}
              </ul>
            </>
          ) : null}
        </Alert>
      ) : null}

      {report && facts ? (
        <>
          <ActiveAlerts report={report} />
          <Overview report={report} facts={facts} />
          <DatabaseSection facts={facts} />
          <StorageSection facts={facts} resource={res("storage")} />
          <EgressSection facts={facts} egress={res("egress")} cached={res("cached_egress")} />
          <AuthSection facts={facts} mau={res("mau")} />
          <FunctionsSection facts={facts} resource={res("function_invocations")} />
          <RealtimeSection facts={facts} />
          <LogsSection facts={facts} />
          <SubscriptionSection report={report} facts={facts} links={links} />
          <HistorySection history={history} report={report} />
          <AlertSettings key={settingsLoads} settings={settings} onSaved={setSettings} />
        </>
      ) : null}
      {!report && !error && busy ? <p className="text-sm text-muted">{t("refreshing")}</p> : null}
    </div>
  );
}

type Report = ReturnType<typeof buildReport>;
type FactsT = UsageResponse["facts"];

function ActiveAlerts({ report }: { report: Report }) {
  const t = useTranslations("SupabaseCC");
  const fmt = useFormat();
  if (!report.alerts.length) return null;
  return (
    <div className="space-y-2" role="region" aria-label={t("al.active")}>
      {report.alerts.map((a) => (
        <Alert key={a.key} tone={a.threshold >= 95 ? "error" : "info"}>
          {t("al.reached", {
            resource: t(`res.${a.key}`),
            percent: fmt.dec.format(a.percent),
            threshold: a.threshold,
          })}
        </Alert>
      ))}
    </div>
  );
}

function UsageCard({ title, r, extra }: { title: string; r?: Resource; extra?: ReactNode }) {
  const t = useTranslations("SupabaseCC");
  const fmt = useFormat();
  if (!r) return null;
  const quotaText = fmt.byUnit(r.quota);
  const remaining = r.used.value !== null && r.quota.value !== null ? fig(Math.max(r.quota.value - r.used.value, 0), "calculated", r.used.unit) : null;
  return (
    <Card className="space-y-2 !p-4">
      <h3 className="text-sm font-medium text-muted">{title}</h3>
      <Val f={r.used} big />
      <Meter percent={r.percent} label={title} />
      <p className="text-xs text-muted">
        {quotaText ? (
          <>
            {t("of", { quota: quotaText })} · {r.percent !== null ? t("used", { percent: fmt.dec.format(r.percent) }) : null}{" "}
            <Kind kind={r.quota.kind} />
          </>
        ) : (
          t("noQuota")
        )}
      </p>
      {remaining ? <p className="text-xs text-muted">{t("remaining", { value: fmt.byUnit(remaining) ?? "" })}</p> : null}
      {extra}
    </Card>
  );
}

function Overview({ report, facts }: { report: Report; facts: FactsT }) {
  const t = useTranslations("SupabaseCC");
  const fmt = useFormat();
  const get = (k: QuotaKey) => report.resources.find((r) => r.key === k);
  const m = facts.metrics;
  const diskPct = m?.disk_size && m.disk_avail !== null ? (100 * (m.disk_size - m.disk_avail)) / m.disk_size : null;
  const resetDate = report.cycle.end;
  const rtReq = facts.api_counts ? facts.api_counts.reduce((a, c) => a + c.realtime, 0) : null;
  return (
    <section aria-labelledby="overview-title" className="space-y-3">
      <h2 id="overview-title" className="text-lg font-bold text-brand">
        {t("overview")}
      </h2>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <Card className="space-y-2 !p-4">
          <h3 className="text-sm font-medium text-muted">{t("cards.plan")}</h3>
          <span className="inline-flex items-center gap-2">
            <span className="text-2xl font-bold text-brand-deep">
              {report.plan.value ? t(`planNames.${report.plan.value}`) : t("planUnknown")}
            </span>
            <Kind kind={report.plan.kind} />
          </span>
          {report.plan.value && report.plan.value in PLAN_MONTHLY_USD ? (
            <p className="text-xs text-muted">
              {t("perMonth", { value: fmt.usd.format(PLAN_MONTHLY_USD[report.plan.value as "free"]) })}{" "}
              <Kind kind="published" />
            </p>
          ) : null}
        </Card>
        <UsageCard title={t("cards.db_size")} r={get("db_size")} />
        <Card className="space-y-2 !p-4">
          <h3 className="text-sm font-medium text-muted">{t("cards.disk")}</h3>
          <Val f={diskPct === null ? unavailable("percent") : fig(diskPct, "live", "percent")} big />
          <Meter percent={diskPct} label={t("cards.disk")} />
          {m?.disk_size ? (
            <p className="text-xs text-muted">
              {fmt.bytes(m.disk_size - (m.disk_avail ?? 0))} / {fmt.bytes(m.disk_size)}
            </p>
          ) : null}
        </Card>
        <UsageCard title={t("cards.storage")} r={get("storage")} />
        <UsageCard title={t("cards.egress")} r={get("egress")} />
        <UsageCard title={t("cards.mau")} r={get("mau")} />
        <UsageCard title={t("cards.function_invocations")} r={get("function_invocations")} />
        <Card className="space-y-2 !p-4">
          <h3 className="text-sm font-medium text-muted">{t("cards.realtime")}</h3>
          <Row label={t("messages")}>
            <Val f={get("realtime_messages")?.used ?? unavailable("count")} />
          </Row>
          <Row label={t("peakConnections")}>
            <Val f={get("realtime_peak_connections")?.used ?? unavailable("count")} />
          </Row>
          <Row label={t("realtimeRequests")}>
            <Val f={rtReq === null ? unavailable("count") : fig(rtReq, "live", "count")} />
          </Row>
        </Card>
        <Card className="space-y-2 !p-4">
          <h3 className="text-sm font-medium text-muted">{t("cards.cycle")}</h3>
          <p className="font-semibold text-brand-deep">
            {t("cycleRange", { start: fmt.date(report.cycle.start), end: fmt.date(new Date(Date.parse(resetDate) - 86_400_000).toISOString()) })}
          </p>
          <p className="text-sm">{t("cycleReset", { date: fmt.date(resetDate) })}</p>
          <p className="text-xs text-muted">
            {report.cycle.kind === "manual" ? t("cycleManual") : t("cycleCalendar")}{" "}
            <Kind kind={report.cycle.kind === "manual" ? "manual" : "estimated"} />
          </p>
        </Card>
        <Card className="space-y-2 !p-4">
          <h3 className="text-sm font-medium text-muted">{t("cards.extra")}</h3>
          <Val f={report.estimatedExtraUsd} big />
          {report.plan.value === "free" ? <p className="text-xs text-muted">{t("freeNoOverage")}</p> : null}
        </Card>
      </div>
    </section>
  );
}

function DatabaseSection({ facts }: { facts: FactsT }) {
  const t = useTranslations("SupabaseCC");
  const fmt = useFormat();
  const d = facts.db?.database;
  const m = facts.metrics;
  const conns = d ? Object.values(d.connections).reduce((a, b) => a + b, 0) : null;
  const mem = m?.mem_total && m.mem_available !== null ? (100 * (m.mem_total - m.mem_available)) / m.mem_total : null;
  return (
    <Section id="sb-db" title={t("sections.database")}>
      <div className="grid gap-x-8 md:grid-cols-2 [&>*]:min-w-0">
        <div>
          <Row label={t("db.size")}>
            <Val f={fig(facts.db?.gauges.db_size_bytes, "live", "bytes")} />
          </Row>
          <Row label={t("db.disk")}>
            <Val f={fig(m?.disk_size, "live", "bytes")} />
          </Row>
          <Row label={t("db.diskUsed")}>
            <Val f={fig(m?.disk_size && m.disk_avail !== null ? m.disk_size - m.disk_avail : null, "live", "bytes")} />
          </Row>
          <Row label={t("db.cpu")}>
            <Val f={fig(m?.cpu_percent, "calculated", "percent", t("db.cpuNote"))} />
          </Row>
          <Row label={t("db.load")}>
            <Val f={fig(m?.load1, "live", "number")} />
          </Row>
          <Row label={t("db.memory")}>
            <Val f={fig(mem, "live", "percent")} />
          </Row>
        </div>
        <div>
          <Row label={t("db.connections")}>
            <span className="inline-flex flex-wrap items-center gap-2">
              <Val f={fig(conns, "live", "count")} />
              {d ? <span className="text-xs text-muted">{t("db.maxConnections", { value: d.max_connections })}</span> : null}
            </span>
          </Row>
          {d ? (
            <p className="py-1 text-xs text-muted">
              {Object.entries(d.connections)
                .map(([state, count]) => t("db.byState", { state, count }))
                .join(" · ")}
            </p>
          ) : null}
          <Row label={t("db.cacheHit")}>
            <Val f={fig(d?.cache_hit_ratio, "live", "percent")} />
          </Row>
          <Row label={t("db.commits")}>
            <Val f={fig(d?.xact_commit, "live", "count")} />
          </Row>
          <Row label={t("db.rollbacks")}>
            <Val f={fig(d?.xact_rollback, "live", "count")} />
          </Row>
          <Row label={t("db.deadlocks")}>
            <Val f={fig(d?.deadlocks, "live", "count")} />
          </Row>
          {d?.stats_reset ? <p className="pt-1 text-xs text-muted">{t("db.statsSince", { date: fmt.date(d.stats_reset) })}</p> : null}
        </div>
      </div>
      {d?.top_queries?.length ? (
        <>
          <h3 className="font-semibold text-brand-deep">
            {t("db.topQueries")} <Kind kind="live" />
          </h3>
          <MiniTable
            head={[t("db.query"), t("db.calls"), t("db.totalMs"), t("db.meanMs")]}
            rows={d.top_queries.map((q) => [
              <code key="q" dir="ltr" className="block max-w-[32rem] break-all text-xs">
                {q.query}
              </code>,
              fmt.num.format(q.calls),
              fmt.dec.format(q.total_ms),
              fmt.dec.format(q.mean_ms),
            ])}
          />
        </>
      ) : null}
      {d?.largest_tables?.length ? (
        <>
          <h3 className="font-semibold text-brand-deep">{t("db.largestTables")}</h3>
          <MiniTable
            head={[t("db.table"), t("db.rows"), t("db.size2")]}
            rows={d.largest_tables.map((x) => [
              <code key="n" dir="ltr" className="text-xs">
                {x.name}
              </code>,
              x.rows_estimate >= 0 ? fmt.num.format(x.rows_estimate) : "—",
              fmt.bytes(x.bytes),
            ])}
          />
        </>
      ) : null}
    </Section>
  );
}

function StorageSection({ facts, resource }: { facts: FactsT; resource?: Resource }) {
  const t = useTranslations("SupabaseCC");
  const fmt = useFormat();
  const st = facts.db?.storage;
  const buckets = st?.buckets ?? [];
  const ids = [...new Set([...WATCHED_BUCKETS, ...buckets.map((b) => b.id)])];
  const remaining =
    resource && resource.used.value !== null && resource.quota.value !== null
      ? fig(Math.max(resource.quota.value - resource.used.value, 0), "calculated", "bytes")
      : unavailable("bytes");
  return (
    <Section id="sb-storage" title={t("sections.storage")}>
      <div className="grid gap-x-8 md:grid-cols-3 [&>*]:min-w-0">
        <Row label={t("st.total")}>
          <Val f={fig(facts.db?.gauges.storage_bytes, "live", "bytes")} />
        </Row>
        <Row label={t("st.objects")}>
          <Val f={fig(facts.db?.gauges.storage_objects, "live", "count")} />
        </Row>
        <Row label={t("st.remaining")}>
          <Val f={remaining} />
        </Row>
      </div>
      <MiniTable
        head={[t("st.bucket"), t("st.files"), t("st.size"), t("st.limit")]}
        rows={ids.map((id) => {
          const b = buckets.find((x) => x.id === id);
          return [
            <span key="id" className="inline-flex flex-wrap items-center gap-2">
              <code dir="ltr">{id}</code>
              {b ? (
                <span className="text-xs text-muted">{b.public ? t("st.public") : t("st.private")}</span>
              ) : (
                <span className="rounded-full bg-gold-light px-2 py-0.5 text-xs text-gold-text">{t("st.missing")}</span>
              )}
            </span>,
            b ? fmt.num.format(b.objects) : "—",
            b ? fmt.bytes(b.bytes) : "—",
            b ? (b.file_size_limit ? fmt.bytes(b.file_size_limit) : t("st.noLimit")) : "—",
          ];
        })}
      />
      <h3 className="font-semibold text-brand-deep">{t("st.largest")}</h3>
      {st?.largest_files?.length ? (
        <MiniTable
          head={[t("st.file"), t("st.bucket"), t("st.size"), t("st.uploaded")]}
          rows={st.largest_files.map((f) => [
            <code key="f" dir="ltr" className="break-all text-xs">
              {f.name}
            </code>,
            <code key="b" dir="ltr" className="text-xs">
              {f.bucket}
            </code>,
            fmt.bytes(f.bytes),
            fmt.date(f.created_at),
          ])}
        />
      ) : (
        <p className="text-sm text-muted">{t("st.noFiles")}</p>
      )}
    </Section>
  );
}

function EgressSection({ facts, egress, cached }: { facts: FactsT; egress?: Resource; cached?: Resource }) {
  const t = useTranslations("SupabaseCC");
  const today = facts.logs?.today;
  const yesterday = facts.logs?.yesterday;
  const est = (v: number | null | undefined) => fig(v, "estimated", "bytes");
  const uncached = (w: typeof today) => (w ? Math.max(w.bytes - w.cached_bytes, 0) : null);
  const cycleUncached =
    egress?.used.value !== null && egress?.used.value !== undefined && cached?.used.value !== null && cached?.used.value !== undefined
      ? Math.max(egress.used.value - cached.used.value, 0)
      : null;
  const remaining =
    egress && egress.used.value !== null && egress.quota.value !== null
      ? fig(Math.max(egress.quota.value - egress.used.value, 0), "calculated", "bytes")
      : unavailable("bytes");
  const counts = facts.api_counts;
  const total = (k: "rest" | "auth" | "storage" | "realtime") =>
    counts ? fig(counts.reduce((a, c) => a + c[k], 0), "live", "count") : unavailable("count");
  return (
    <Section id="sb-egress" title={t("sections.egress")}>
      <p className="text-xs text-muted">{t("eg.note")}</p>
      <MiniTable
        head={["", t("eg.today"), t("eg.yesterday"), t("eg.cycle")]}
        rows={[
          [t("eg.total"), <Val key="a" f={est(today?.bytes)} />, <Val key="b" f={est(yesterday?.bytes)} />, <Val key="c" f={egress?.used ?? unavailable("bytes")} />],
          [t("eg.cached"), <Val key="a" f={est(today?.cached_bytes)} />, <Val key="b" f={est(yesterday?.cached_bytes)} />, <Val key="c" f={cached?.used ?? unavailable("bytes")} />],
          [t("eg.uncached"), <Val key="a" f={est(uncached(today))} />, <Val key="b" f={est(uncached(yesterday))} />, <Val key="c" f={est(cycleUncached)} />],
        ]}
      />
      <div className="grid gap-x-8 md:grid-cols-2 [&>*]:min-w-0">
        <Row label={t("eg.quota")}>
          <Val f={egress?.quota ?? unavailable("bytes")} />
        </Row>
        <Row label={t("eg.remaining")}>
          <Val f={remaining} />
        </Row>
      </div>
      <h3 className="font-semibold text-brand-deep">{t("eg.requests")}</h3>
      <div className="grid gap-x-8 md:grid-cols-2 [&>*]:min-w-0">
        <Row label={t("eg.rest")}>
          <Val f={total("rest")} />
        </Row>
        <Row label={t("eg.authReq")}>
          <Val f={total("auth")} />
        </Row>
        <Row label={t("eg.storageReq")}>
          <Val f={total("storage")} />
        </Row>
        <Row label={t("eg.realtimeReq")}>
          <Val f={total("realtime")} />
        </Row>
      </div>
    </Section>
  );
}

function AuthSection({ facts, mau }: { facts: FactsT; mau?: Resource }) {
  const t = useTranslations("SupabaseCC");
  const fmt = useFormat();
  const a = facts.db?.auth;
  const live = (v: number | null | undefined) => fig(v, "live", "count");
  return (
    <Section id="sb-auth" title={t("sections.auth")}>
      <div className="grid gap-x-8 md:grid-cols-2 [&>*]:min-w-0">
        <div>
          <Row label={t("au.total")}>
            <Val f={live(a?.total_users)} />
          </Row>
          <Row label={t("au.confirmed")}>
            <Val f={live(a?.confirmed_users)} />
          </Row>
          <Row label={t("au.mau")}>
            <Val f={mau?.used ?? unavailable("count")} />
          </Row>
          <Row label={t("au.signupsCycle")}>
            <Val f={live(a?.signups_cycle)} />
          </Row>
        </div>
        <div>
          <Row label={t("au.requests")}>
            <Val f={facts.api_counts ? live(facts.api_counts.reduce((x, c) => x + c.auth, 0)) : unavailable("count")} />
          </Row>
          <Row label={t("au.logins24")}>
            <Val f={live(facts.logs?.today?.logins)} />
          </Row>
          <Row label={t("au.loginsY")}>
            <Val f={live(facts.logs?.yesterday?.logins)} />
          </Row>
          <Row label={t("au.errors")}>
            <Val f={live(facts.logs?.today?.auth_errors)} />
          </Row>
        </div>
      </div>
      <h3 className="font-semibold text-brand-deep">{t("au.signups30")}</h3>
      <BarChart
        points={a?.signups_30d ?? []}
        fmt={(n) => fmt.num.format(n)}
        label={t("au.signups30")}
        locale={fmt.locale}
        empty={t("chartNoData")}
        color="#0F8B8D"
      />
    </Section>
  );
}

function FunctionsSection({ facts, resource }: { facts: FactsT; resource?: Resource }) {
  const t = useTranslations("SupabaseCC");
  const fmt = useFormat();
  const today = facts.logs?.today;
  const max = facts.entitlements?.["function.max_count"];
  const remaining =
    resource && resource.used.value !== null && resource.quota.value !== null
      ? fig(Math.max(resource.quota.value - resource.used.value, 0), "calculated", "count")
      : unavailable("count");
  return (
    <Section id="sb-fn" title={t("sections.functions")}>
      <div className="grid gap-x-8 md:grid-cols-2 [&>*]:min-w-0">
        <div>
          <Row label={t("fn.invocations")}>
            <Val f={resource?.used ?? unavailable("count")} />
          </Row>
          <Row label={t("fn.quota")}>
            <Val f={resource?.quota ?? unavailable("count")} />
          </Row>
          <Row label={t("fn.remaining")}>
            <Val f={remaining} />
          </Row>
        </div>
        <div>
          <Row label={t("fn.today")}>
            <Val f={fig(today?.fn_invocations, "live", "count")} />
          </Row>
          <Row label={t("fn.errors")}>
            <Val f={fig(today?.fn_errors, "live", "count")} />
          </Row>
          <Row label={t("fn.avg")}>
            <span className="inline-flex items-center gap-2">
              <span className="font-semibold text-brand-deep">
                {today?.fn_avg_ms !== null && today?.fn_avg_ms !== undefined ? `${fmt.dec.format(today.fn_avg_ms)} ms` : t("unavailableShort")}
              </span>
              <Kind kind={today?.fn_avg_ms !== null && today?.fn_avg_ms !== undefined ? "live" : "unavailable"} />
            </span>
          </Row>
        </div>
      </div>
      <h3 className="font-semibold text-brand-deep">
        {t("fn.deployed")} {facts.functions ? <Kind kind="live" /> : <Kind kind="unavailable" />}
      </h3>
      {max && !max.unlimited && max.value ? <p className="text-xs text-muted">{t("fn.maxCount", { value: max.value })}</p> : null}
      {facts.functions ? (
        facts.functions.length ? (
          <MiniTable
            head={[t("fn.name"), t("fn.status"), t("fn.version")]}
            rows={facts.functions.map((f) => [
              <code key="n" dir="ltr">
                {f.slug}
              </code>,
              f.status,
              String(f.version),
            ])}
          />
        ) : (
          <p className="text-sm text-muted">{t("fn.none")}</p>
        )
      ) : null}
    </Section>
  );
}

function RealtimeSection({ facts }: { facts: FactsT }) {
  const t = useTranslations("SupabaseCC");
  const limit = facts.entitlements?.["realtime.max_concurrent_users"];
  return (
    <Section id="sb-rt" title={t("sections.realtime")}>
      <p className="text-sm text-muted">{t("rt.note")}</p>
      <div className="grid gap-x-8 md:grid-cols-2 [&>*]:min-w-0">
        <Row label={t("messages")}>
          <Val f={unavailable("count")} />
        </Row>
        <Row label={t("peakConnections")}>
          <Val f={unavailable("count")} />
        </Row>
        <Row label={t("rt.limit")}>
          <Val f={limit && !limit.unlimited ? fig(limit.value, "live", "count") : unavailable("count")} />
        </Row>
        <Row label={t("rt.eventsToday")}>
          <Val f={fig(facts.logs?.today?.realtime_events, "live", "count")} />
        </Row>
      </div>
    </Section>
  );
}

function DaysVal({ f }: { f: Figure }) {
  const t = useTranslations("SupabaseCC");
  return (
    <span className="inline-flex items-center gap-2">
      <span className="font-semibold text-brand-deep">
        {f.value !== null ? t("lg.days", { value: f.value }) : <span className="font-normal text-muted">{t("unavailableShort")}</span>}
      </span>
      <Kind kind={f.kind} />
    </span>
  );
}

function LogsSection({ facts }: { facts: FactsT }) {
  const t = useTranslations("SupabaseCC");
  const fmt = useFormat();
  const sources = facts.logs?.sources_24h;
  const ent = facts.entitlements;
  const days = (key: string) => {
    const e = ent?.[key];
    return e && e.value !== undefined ? fig(e.value, "live", "count") : unavailable("count");
  };
  const b = facts.backups;
  const latest = b?.items.length ? [...b.items].sort((x, y) => y.inserted_at.localeCompare(x.inserted_at))[0] : null;
  return (
    <Section id="sb-logs" title={t("sections.logs")}>
      <div className="grid gap-x-8 md:grid-cols-2 [&>*]:min-w-0">
        <div>
          <Row label={t("lg.events")}>
            <Val f={sources ? fig(sources.reduce((a, s) => a + s.count, 0), "live", "count") : unavailable("count")} />
          </Row>
          <Row label={t("lg.retention")}>
            <DaysVal f={days("log.retention_days")} />
          </Row>
          <Row label={t("lg.queryUsage")}>
            <Val f={unavailable("count", t("lg.queryNote"))} />
          </Row>
          {sources?.length ? (
            <MiniTable
              head={[t("lg.source"), t("lg.count")]}
              rows={sources.map((s) => [
                <code key="s" dir="ltr">
                  {s.source}
                </code>,
                fmt.num.format(s.count),
              ])}
            />
          ) : null}
        </div>
        <div>
          <Row label={t("lg.pitr")}>
            {b ? (
              <span className="inline-flex items-center gap-2">
                {b.pitr_enabled ? t("lg.enabled") : t("lg.disabled")} <Kind kind="live" />
              </span>
            ) : (
              <Val f={unavailable("count")} />
            )}
          </Row>
          <Row label={t("lg.backupCount")}>
            <Val f={b ? fig(b.items.length, "live", "count") : unavailable("count")} />
          </Row>
          <Row label={t("lg.lastBackup")}>
            {latest ? (
              <span className="inline-flex items-center gap-2">
                {fmt.dateTime(latest.inserted_at)} · {latest.status} <Kind kind="live" />
              </span>
            ) : (
              <Val f={unavailable("count")} />
            )}
          </Row>
          <Row label={t("lg.backupRetention")}>
            <DaysVal f={days("backup.retention_days")} />
          </Row>
          <Row label={t("lg.schedule")}>
            {b?.items.length ? (
              <span className="inline-flex items-center gap-2">
                {t("lg.scheduleDaily")} <Kind kind="calculated" />
              </span>
            ) : (
              <Val f={unavailable("count")} />
            )}
          </Row>
          <Row label={t("lg.backupSize")}>
            <Val f={unavailable("bytes")} />
          </Row>
          {b && !b.items.length ? <p className="pt-2 text-xs text-muted">{t("lg.noBackups")}</p> : null}
        </div>
      </div>
    </Section>
  );
}

function SubscriptionSection({
  report,
  facts,
  links,
}: {
  report: Report;
  facts: FactsT;
  links: Record<"billing" | "usage" | "settings" | "computeDisk" | "backupsPage" | "pricing", string>;
}) {
  const t = useTranslations("SupabaseCC");
  const fmt = useFormat();
  const compute = facts.addons?.selected.find((a) => a.type === "compute_instance");
  const plan = report.plan.value;
  const quotas = plan && plan in PLAN_QUOTAS ? PLAN_QUOTAS[plan as "free"] : null;
  return (
    <Section id="sb-sub" title={t("sections.subscription")}>
      <div className="grid gap-x-8 md:grid-cols-2 [&>*]:min-w-0">
        <Row label={t("sub.current")}>
          <span className="inline-flex items-center gap-2">
            <span className="font-semibold text-brand-deep">{plan ? t(`planNames.${plan}`) : t("planUnknown")}</span>
            <Kind kind={report.plan.kind} />
          </span>
        </Row>
        <Row label={t("sub.compute")}>
          {compute ? (
            <span className="inline-flex items-center gap-2">
              {compute.name}
              {compute.price ? ` · ${compute.price}` : ""} <Kind kind="live" />
            </span>
          ) : (
            <Val f={unavailable("count")} />
          )}
        </Row>
      </div>
      <Alert>{t("sub.noAuto")}</Alert>

      <h3 className="font-semibold text-brand-deep">
        {t("sub.included")} {quotas ? <Kind kind="published" /> : null}
      </h3>
      <MiniTable
        head={[t("sub.resource"), t("sub.used"), t("sub.quota"), t("sub.projected"), t("sub.exhaust"), t("sub.overage")]}
        rows={report.resources.map((r) => [
          t(`res.${r.key}`),
          <Val key="u" f={r.used} />,
          <Val key="q" f={r.quota} />,
          <Val key="p" f={r.projected} />,
          r.daysToExhaustion !== null
            ? t("sub.daysValue", { value: fmt.num.format(Math.floor(r.daysToExhaustion)) })
            : r.used.value !== null && r.quota.value !== null
              ? t("sub.notReached")
              : "—",
          <Val key="o" f={r.overage} />,
        ])}
      />

      <h3 className="font-semibold text-brand-deep">{t("sub.costs")}</h3>
      <div className="flex flex-wrap items-center gap-4">
        <Val f={report.estimatedExtraUsd} big />
      </div>
      <p className="text-xs text-muted">{t("sub.costNote", { date: PRICING_CHECKED })}</p>

      <h3 className="font-semibold text-brand-deep">{t("sub.addons")}</h3>
      {facts.addons?.available.length ? (
        <MiniTable
          head={[t("sub.resource"), "", ""]}
          rows={facts.addons.available.slice(0, 20).map((a) => [<code key="t" dir="ltr">{a.type}</code>, a.name, a.price ?? "—"])}
        />
      ) : (
        <p className="text-sm text-muted">{t("sub.addonsNone")}</p>
      )}

      <h3 className="font-semibold text-brand-deep">{t("sub.recommend")}</h3>
      {report.recommendations.length ? (
        <ul className="ms-5 list-disc space-y-1 text-sm">
          {report.recommendations.map((r) => (
            <li key={`${r.code}:${r.key ?? ""}`}>
              {t(`rec.${r.code}` as "rec.setToken", { resource: r.key ? t(`res.${r.key}`) : "" })}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted">{t("sub.noRecommend")}</p>
      )}

      <h3 className="font-semibold text-brand-deep">{t("sub.links")}</h3>
      <ul className="flex flex-wrap gap-2">
        {(Object.keys(links) as (keyof typeof links)[]).map((k) => (
          <li key={k}>
            <a
              href={links[k]}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex rounded-lg border border-line px-3 py-1.5 text-sm no-underline hover:border-brand-2"
            >
              {t(`sub.${k}`)} ↗
            </a>
          </li>
        ))}
      </ul>
    </Section>
  );
}

function monthly(points: DailyPoint[], gauge: boolean): DailyPoint[] {
  const by = new Map<string, number>();
  for (const p of points) {
    const m = `${p.day.slice(0, 7)}-01`;
    by.set(m, gauge ? Math.max(by.get(m) ?? 0, p.value) : (by.get(m) ?? 0) + p.value);
  }
  return [...by.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([day, value]) => ({ day, value }));
}

function HistorySection({ history, report }: { history: Record<string, DailyPoint[]>; report: Report }) {
  const t = useTranslations("SupabaseCC");
  const fmt = useFormat();
  const available = HISTORY_METRICS.filter((m) => history[m]?.length);
  const [metric, setMetric] = useState<string>("egress_bytes");
  const chosen = available.includes(metric as (typeof HISTORY_METRICS)[number]) ? metric : (available[0] ?? metric);
  const pts = history[chosen] ?? [];
  const f = (n: number) => (BYTE_METRICS.has(chosen) ? fmt.bytes(n) : fmt.num.format(n));
  const daily = pts.slice(-30);
  const comparable = report.resources.filter((r) => r.percent !== null);
  return (
    <Section id="sb-hist" title={t("sections.history")}>
      {available.length ? (
        <>
          <label className="flex flex-wrap items-center gap-3 text-sm">
            <span className="text-muted">{t("hist.metric")}</span>
            <select
              value={chosen}
              onChange={(e) => setMetric(e.target.value)}
              className="min-h-11 rounded-lg border border-line bg-white px-3"
            >
              {available.map((m) => (
                <option key={m} value={m}>
                  {t(`hist.m.${m}`)}
                </option>
              ))}
            </select>
          </label>
          <div className="grid gap-6 lg:grid-cols-2 [&>*]:min-w-0">
            <div>
              <h3 className="mb-2 font-semibold text-brand-deep">{t("hist.daily")}</h3>
              <BarChart points={daily} fmt={f} label={t("hist.daily")} locale={fmt.locale} empty={t("chartNoData")} />
            </div>
            <div>
              <h3 className="mb-2 font-semibold text-brand-deep">{t("hist.monthly")}</h3>
              <BarChart
                points={monthly(pts, GAUGE_METRICS.has(chosen))}
                fmt={f}
                label={t("hist.monthly")}
                locale={fmt.locale}
                empty={t("chartNoData")}
                color="#C8962E"
              />
            </div>
          </div>
          <div>
            <h3 className="mb-2 font-semibold text-brand-deep">{t("hist.trend")}</h3>
            <LineChart
              series={[
                { name: t("hist.m.db_size_bytes"), points: history.db_size_bytes ?? [] },
                { name: t("hist.m.storage_bytes"), points: history.storage_bytes ?? [] },
                { name: t("hist.m.disk_used_bytes"), points: history.disk_used_bytes ?? [] },
              ].filter((s) => s.points.length)}
              fmt={(n) => fmt.bytes(n)}
              label={t("hist.trend")}
              locale={fmt.locale}
              empty={t("chartNoData")}
            />
          </div>
        </>
      ) : (
        <p className="text-sm text-muted">{t("hist.noData")}</p>
      )}
      <div className="grid gap-6 lg:grid-cols-2 [&>*]:min-w-0">
        <div>
          <h3 className="mb-2 font-semibold text-brand-deep">
            {t("hist.forecast")} <Kind kind="estimated" />
          </h3>
          <MiniTable
            head={[t("sub.resource"), t("sub.exhaust")]}
            rows={report.resources
              .filter((r) => r.used.value !== null && r.quota.value !== null)
              .map((r) => [
                t(`res.${r.key}`),
                r.daysToExhaustion !== null
                  ? t("sub.daysValue", { value: fmt.num.format(Math.floor(r.daysToExhaustion)) })
                  : t("sub.notReached"),
              ])}
          />
        </div>
        <div>
          <h3 className="mb-2 font-semibold text-brand-deep">{t("hist.comparison")}</h3>
          <ul className="space-y-3">
            {comparable.map((r) => (
              <li key={r.key} className="space-y-1 text-sm">
                <div className="flex justify-between gap-2">
                  <span>{t(`res.${r.key}`)}</span>
                  <span className="font-semibold">{fmt.dec.format(r.percent!)}%</span>
                </div>
                <Meter percent={r.percent} label={t(`res.${r.key}`)} />
              </li>
            ))}
            {!comparable.length ? <li className="text-sm text-muted">{t("noQuota")}</li> : null}
          </ul>
        </div>
      </div>
    </Section>
  );
}

function AlertSettings({ settings, onSaved }: { settings: Settings; onSaved: (s: Settings) => void }) {
  const t = useTranslations("SupabaseCC");
  const [enabled, setEnabled] = useState(settings.alerts_enabled);
  const [thresholds, setThresholds] = useState(settings.thresholds.join(", "));
  const [cycleDay, setCycleDay] = useState(settings.billing_cycle_day ? String(settings.billing_cycle_day) : "");
  const [plan, setPlan] = useState(settings.plan_override ?? "");
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const th = parseThresholds(thresholds);
    const day = cycleDay.trim() ? Number(cycleDay) : null;
    if (!th || (day !== null && (!Number.isInteger(day) || day < 1 || day > 28))) {
      setStatus("error");
      return;
    }
    setStatus("saving");
    const next: Settings = {
      alerts_enabled: enabled,
      thresholds: th,
      billing_cycle_day: day,
      plan_override: (plan || null) as Settings["plan_override"],
    };
    if (await saveSettings(next)) {
      onSaved(next);
      setStatus("saved");
    } else setStatus("error");
  }

  const input = "min-h-11 w-full rounded-lg border border-line bg-white px-3";
  return (
    <Section id="sb-alerts" title={t("sections.alerts")}>
      <p className="text-sm text-muted">{t("al.intro")}</p>
      <form onSubmit={save} className="grid gap-4 md:grid-cols-2">
        <label className="flex items-center gap-3 text-sm md:col-span-2">
          <input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} className="h-5 w-5" />
          {t("al.enabled")}
        </label>
        <label className="space-y-1 text-sm">
          <span className="font-medium">{t("al.thresholds")}</span>
          <input dir="ltr" value={thresholds} onChange={(e) => setThresholds(e.target.value)} className={input} />
          <span className="block text-xs text-muted">{t("al.thresholdsHelp")}</span>
        </label>
        <label className="space-y-1 text-sm">
          <span className="font-medium">{t("al.cycleDay")}</span>
          <input
            type="number"
            min={1}
            max={28}
            inputMode="numeric"
            value={cycleDay}
            onChange={(e) => setCycleDay(e.target.value)}
            className={input}
          />
          <span className="block text-xs text-muted">{t("al.cycleDayHelp")}</span>
        </label>
        <label className="space-y-1 text-sm">
          <span className="font-medium">{t("al.planOverride")}</span>
          <select value={plan} onChange={(e) => setPlan(e.target.value)} className={input}>
            <option value="">{t("al.planAuto")}</option>
            <option value="free">{t("planNames.free")}</option>
            <option value="pro">{t("planNames.pro")}</option>
            <option value="team">{t("planNames.team")}</option>
          </select>
        </label>
        <div className="flex flex-wrap items-center gap-3 md:col-span-2">
          <Button type="submit" disabled={status === "saving"}>
            {t("al.save")}
          </Button>
          <span role="status" className="text-sm">
            {status === "saved" ? t("al.saved") : status === "error" ? <span className="text-danger">{t("al.saveError")}</span> : null}
          </span>
        </div>
      </form>
    </Section>
  );
}
