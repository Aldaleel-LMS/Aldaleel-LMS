import { describe, expect, it } from "vitest";
import {
  attendanceOpen,
  attendanceRate,
  groupSummary,
  lessonPercent,
  splitSessions,
  tripoliDay,
} from "@/lib/trainer/stats";
import { materialSchema, parseAttendanceSheet } from "@/lib/validation/trainer";

const E1 = "11111111-1111-4111-8111-111111111111";
const E2 = "22222222-2222-4222-8222-222222222222";
const S = "33333333-3333-4333-8333-333333333333";
const G = "44444444-4444-4444-8444-444444444444";

describe("tripoliDay", () => {
  it("uses Tripoli time (UTC+2), not UTC", () => {
    expect(tripoliDay("2026-12-04T22:30:00Z")).toBe("2026-12-05");
    expect(tripoliDay("2026-12-04T21:59:00Z")).toBe("2026-12-04");
  });
});

describe("splitSessions", () => {
  const now = Date.parse("2026-12-04T10:00:00Z");
  const s = (id: string, starts: string) => ({ id, starts_at: starts, ends_at: starts });
  it("splits by Tripoli calendar day and sorts each part", () => {
    const parts = splitSessions(
      [
        s("late-today", "2026-12-04T20:00:00Z"),
        s("tomorrow", "2026-12-05T08:00:00Z"),
        s("early-today", "2026-12-04T06:00:00Z"),
        s("yesterday", "2026-12-03T08:00:00Z"),
        s("last-week", "2026-11-27T08:00:00Z"),
        s("after-midnight-local", "2026-12-04T22:30:00Z"),
      ],
      now,
    );
    expect(parts.today.map((x) => x.id)).toEqual(["early-today", "late-today"]);
    expect(parts.upcoming.map((x) => x.id)).toEqual(["after-midnight-local", "tomorrow"]);
    expect(parts.past.map((x) => x.id)).toEqual(["yesterday", "last-week"]);
  });
});

describe("attendanceOpen", () => {
  const now = Date.parse("2026-12-04T10:00:00Z");
  it("opens 15 minutes before the start", () => {
    expect(attendanceOpen({ starts_at: "2026-12-04T10:15:00Z" }, now)).toBe(true);
    expect(attendanceOpen({ starts_at: "2026-12-04T10:16:00Z" }, now)).toBe(false);
    expect(attendanceOpen({ starts_at: "2026-12-01T10:00:00Z" }, now)).toBe(true);
  });
});

describe("rates", () => {
  it("leaves excused out of the attendance rate and returns null with no marks", () => {
    expect(attendanceRate({ present: 3, late: 1, absent: 1 })).toBe(80);
    expect(attendanceRate({ present: 0, late: 0, absent: 0 })).toBeNull();
  });
  it("returns null progress for a course without lessons", () => {
    expect(lessonPercent({ lessons_done: 0, lessons_total: 0 })).toBeNull();
    expect(lessonPercent({ lessons_done: 2, lessons_total: 3 })).toBe(66);
  });
  it("summarises a group from recorded rows only", () => {
    const row = {
      lessons_total: 4,
      present: 0,
      late: 0,
      absent: 0,
      excused: 0,
      exams_taken: 0,
      exams_passed: 0,
    };
    expect(groupSummary([])).toEqual({
      trainees: 0,
      avgProgress: null,
      attendanceRate: null,
      passRate: null,
    });
    expect(
      groupSummary([
        { ...row, lessons_done: 4, present: 2, exams_taken: 1, exams_passed: 1 },
        { ...row, lessons_done: 1, absent: 2, excused: 1, exams_taken: 1 },
      ]),
    ).toEqual({ trainees: 2, avgProgress: 63, attendanceRate: 50, passRate: 50 });
  });
});

describe("parseAttendanceSheet", () => {
  it("keeps rows with a status and skips empty ones", () => {
    const r = parseAttendanceSheet({
      session_id: S,
      [`status:${E1}`]: "present",
      [`note:${E1}`]: "  ",
      [`note:${E2}`]: "not marked",
    });
    expect(r).toEqual({
      ok: true,
      sessionId: S,
      entries: [{ enrollment_id: E1, status: "present", note: null }],
    });
  });
  it("rejects an unknown status, a bad id and an empty sheet", () => {
    expect(parseAttendanceSheet({ session_id: S, [`status:${E1}`]: "asleep" }).ok).toBe(false);
    expect(parseAttendanceSheet({ session_id: S, "status:nope": "present" }).ok).toBe(false);
    expect(parseAttendanceSheet({ session_id: S })).toEqual({ ok: false, error: "attendanceEmpty" });
    expect(parseAttendanceSheet({ session_id: "x", [`status:${E1}`]: "present" })).toEqual({
      ok: false,
      error: "invalid",
    });
  });
  it("limits notes to 500 characters", () => {
    const r = parseAttendanceSheet({
      session_id: S,
      [`status:${E1}`]: "late",
      [`note:${E1}`]: "x".repeat(501),
    });
    expect(r).toEqual({ ok: false, fieldErrors: { [`note:${E1}`]: "tooLong" } });
  });
});

describe("materialSchema", () => {
  it("requires https links and both titles", () => {
    const base = { group_id: G, title_ar: "شرائح", title_en: "Slides", url: "https://example.org/a" };
    expect(materialSchema.safeParse(base).success).toBe(true);
    expect(materialSchema.safeParse({ ...base, url: "http://example.org/a" }).success).toBe(false);
    expect(materialSchema.safeParse({ ...base, url: "javascript:alert(1)" }).success).toBe(false);
    expect(materialSchema.safeParse({ ...base, title_en: "" }).success).toBe(false);
    expect(materialSchema.parse(base).is_visible).toBe(false);
    expect(materialSchema.parse({ ...base, is_visible: "on" }).is_visible).toBe(true);
  });
});
