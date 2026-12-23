import { describe, expect, it } from "vitest";
import { lessonPercent, tripoliDay } from "@/lib/trainer/stats";

describe("tripoliDay", () => {
  it("uses Tripoli time (UTC+2), not UTC", () => {
    expect(tripoliDay("2026-12-04T22:30:00Z")).toBe("2026-12-05");
    expect(tripoliDay("2026-12-04T21:59:00Z")).toBe("2026-12-04");
  });
});

describe("lessonPercent", () => {
  it("returns null progress for a course without lessons", () => {
    expect(lessonPercent({ lessons_done: 0, lessons_total: 0 })).toBeNull();
    expect(lessonPercent({ lessons_done: 2, lessons_total: 3 })).toBe(66);
  });
});
