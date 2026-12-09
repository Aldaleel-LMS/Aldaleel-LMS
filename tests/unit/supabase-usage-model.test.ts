import { describe, expect, it } from "vitest";
import {
  buildAlerts,
  buildReport,
  cpuPercent,
  cycleBounds,
  dailySlope,
  DEFAULT_SETTINGS,
  parsePrometheus,
  parseThresholds,
  PLAN_QUOTAS,
  summarizeMetrics,
  type Facts,
} from "../../supabase/functions/_shared/usage-model";

const GB = 1024 ** 3;

function facts(over: Partial<Facts> = {}): Facts {
  return {
    fetched_at: "2026-12-15T12:00:00Z",
    project: { ref: "abc" },
    config: { management_token: true, metrics: "management" },
    errors: [],
    plan: "free",
    entitlements: null,
    addons: null,
    backups: null,
    db: {
      generated_at: "2026-12-15T12:00:00Z",
      cycle_start: "2026-12-01T00:00:00Z",
      gauges: { db_size_bytes: 400 * 1024 ** 2, storage_bytes: 0.5 * GB, auth_users: 10, storage_objects: 3 },
      database: {
        version: "17",
        max_connections: 60,
        connections: { active: 1 },
        cache_hit_ratio: 99,
        xact_commit: 1,
        xact_rollback: 0,
        deadlocks: 0,
        stats_reset: null,
        largest_tables: [],
      },
      auth: { total_users: 10, confirmed_users: 9, signups_cycle: 2, signups_30d: [], mau_calculated: 5 },
    },
    metrics: null,
    api_counts: null,
    logs: null,
    functions: null,
    ...over,
  };
}

describe("cycleBounds", () => {
  it("uses the calendar month when no day is set", () => {
    const c = cycleBounds(new Date("2026-12-15T12:00:00Z"), null);
    expect(c).toEqual({
      start: "2026-12-01T00:00:00.000Z",
      end: "2027-01-01T00:00:00.000Z",
      kind: "calendar",
    });
  });
  it("starts in the previous month before the reset day", () => {
    const c = cycleBounds(new Date("2026-12-05T12:00:00Z"), 12);
    expect(c.start).toBe("2026-11-12T00:00:00.000Z");
    expect(c.end).toBe("2026-12-12T00:00:00.000Z");
    expect(c.kind).toBe("manual");
  });
});

describe("buildReport", () => {
  it("labels sources and compares with published quotas", () => {
    const r = buildReport(facts(), DEFAULT_SETTINGS, {}, new Date("2026-12-15T12:00:00Z"));
    const db = r.resources.find((x) => x.key === "db_size")!;
    expect(r.plan).toEqual({ value: "free", kind: "live" });
    expect(db.used.kind).toBe("live");
    expect(db.quota).toMatchObject({ value: PLAN_QUOTAS.free.db_size, kind: "published" });
    expect(Math.round(db.percent!)).toBe(80);
    expect(r.alerts.map((a) => [a.key, a.threshold])).toContainEqual(["db_size", 70]);
    expect(r.resources.find((x) => x.key === "mau")!.used.kind).toBe("calculated");
    expect(r.resources.find((x) => x.key === "realtime_messages")!.used.kind).toBe("unavailable");
    expect(r.resources.find((x) => x.key === "egress")!.used.kind).toBe("unavailable");
  });

  it("never invents a quota when the plan is unknown", () => {
    const r = buildReport(facts({ plan: null }), DEFAULT_SETTINGS, {}, new Date("2026-12-15T12:00:00Z"));
    expect(r.plan.kind).toBe("unavailable");
    expect(r.resources.every((x) => x.quota.value === null)).toBe(true);
    expect(r.alerts).toEqual([]);
    expect(r.estimatedExtraUsd.kind).toBe("unavailable");
    expect(r.recommendations.map((x) => x.code)).toContain("setPlan");
  });

  it("uses the admin's plan only when the API cannot report it", () => {
    const s = { ...DEFAULT_SETTINGS, plan_override: "pro" as const };
    expect(buildReport(facts({ plan: null }), s, {}).plan).toEqual({ value: "pro", kind: "manual" });
    expect(buildReport(facts({ plan: "team" }), s, {}).plan).toEqual({ value: "team", kind: "live" });
  });

  it("projects cycle sums and prices overage on Pro", () => {
    const history = {
      egress_bytes: Array.from({ length: 14 }, (_, i) => ({
        day: `2026-12-${String(i + 1).padStart(2, "0")}`,
        value: 20 * GB,
      })),
    };
    const r = buildReport(
      facts({ plan: "pro" }),
      DEFAULT_SETTINGS,
      history,
      new Date("2026-12-15T00:00:00Z"),
    );
    const eg = r.resources.find((x) => x.key === "egress")!;
    expect(eg.used).toMatchObject({ value: 280 * GB, kind: "estimated" });
    expect(eg.projected.value! / GB).toBeCloseTo(620, 0); // 20 GB/day * 31 days
    expect(eg.daysToExhaustion).toBe(0);
    expect(eg.overage.value).toBeCloseTo((620 - 250) * 0.09, 1);
    expect(r.alerts[0]).toMatchObject({ key: "egress", threshold: 100 });
  });

  it("does not alert when alerts are disabled", () => {
    const r = buildReport(facts(), { ...DEFAULT_SETTINGS, alerts_enabled: false }, {});
    expect(r.alerts).toEqual([]);
  });
});

describe("helpers", () => {
  it("picks the highest threshold reached", () => {
    const res = buildReport(facts(), DEFAULT_SETTINGS, {}).resources;
    expect(buildAlerts(res, [50, 75, 90]).find((a) => a.key === "db_size")?.threshold).toBe(75);
  });
  it("computes a daily slope", () => {
    expect(
      dailySlope([
        { day: "2026-12-01", value: 0 },
        { day: "2026-12-02", value: 10 },
        { day: "2026-12-03", value: 20 },
      ]),
    ).toBeCloseTo(10);
    expect(dailySlope([{ day: "2026-12-01", value: 1 }])).toBeNull();
  });
  it("parses thresholds", () => {
    expect(parseThresholds("95, 70،85 100")).toEqual([70, 85, 95, 100]);
    expect(parseThresholds("0, 50")).toBeNull();
    expect(parseThresholds("abc")).toBeNull();
  });
  it("reads Prometheus metrics and CPU between scrapes", () => {
    const text = [
      "# HELP node_cpu_seconds_total x",
      'node_cpu_seconds_total{cpu="0",mode="idle"} 90',
      'node_cpu_seconds_total{cpu="0",mode="user"} 10',
      'node_cpu_seconds_total{cpu="1",mode="idle"} 80',
      "node_memory_MemTotal_bytes 1000",
      "node_memory_MemAvailable_bytes 250",
      'node_filesystem_size_bytes{mountpoint="/data",fstype="ext4"} 8000',
      'node_filesystem_avail_bytes{mountpoint="/data",fstype="ext4"} 6000',
      "node_load1 0.5",
    ].join("\n");
    const m = summarizeMetrics(parsePrometheus(text));
    expect(m).toMatchObject({
      cpu_total_seconds: 180,
      cpu_idle_seconds: 170,
      cpu_count: 2,
      mem_total: 1000,
      disk_size: 8000,
      disk_avail: 6000,
      load1: 0.5,
    });
    expect(cpuPercent({ cpu_total_seconds: 100, cpu_idle_seconds: 95 }, m)).toBeCloseTo(6.25, 2);
    expect(cpuPercent(null, m)).toBeNull();
  });
});
