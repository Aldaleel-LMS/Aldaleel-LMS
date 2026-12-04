import { describe, expect, it } from "vitest";
import { changedFields, dashboardRange, toMetrics } from "@/lib/admin/dashboard";
import { ratingSchema } from "@/lib/validation/ratings";
import { trimHistory, tutorRequestSchema, TUTOR_MAX_CHARS, TUTOR_MAX_TURNS } from "@/lib/validation/tutor";
import { TUTOR_SYSTEM } from "@/lib/tutor/prompt";

describe("dashboard range", () => {
  it("defaults to the last 30 days", () => {
    expect(dashboardRange(undefined, undefined, "2026-12-04")).toEqual({
      from: "2026-11-05",
      to: "2026-12-04",
    });
  });
  it("rejects impossible dates and swaps a reversed range", () => {
    expect(dashboardRange("2026-02-30", "2026-12-01", "2026-12-04").from).toBe("2026-11-02");
    expect(dashboardRange("2026-12-10", "2026-12-01", "2026-12-04")).toEqual({
      from: "2026-12-01",
      to: "2026-12-10",
    });
    expect(dashboardRange(["x"], "nope", "2026-12-04").to).toBe("2026-12-04");
  });
});

describe("dashboard figures", () => {
  it("maps rows, keeps nulls and ignores unknown names", () => {
    const m = toMetrics([
      { metric: "enrollments", value: 3 },
      { metric: "revenue_lyd", value: "350.00" },
      { metric: "rating_average", value: null },
      { metric: "hacked", value: 9 },
    ]);
    expect(m.enrollments).toBe(3);
    expect(m.revenue_lyd).toBe(350);
    expect(m.rating_average).toBeNull();
    expect(m.certificates).toBeNull();
    expect("hacked" in m).toBe(false);
  });
});

describe("audit changes", () => {
  it("lists changed fields, ignoring updated_at", () => {
    expect(changedFields({ a: 1, b: 2, updated_at: "x" }, { a: 1, b: 3, c: 4, updated_at: "y" })).toEqual([
      "b",
      "c",
    ]);
    expect(changedFields(null, { a: 1 })).toEqual(["a"]);
  });
});

describe("tutor request", () => {
  const q = (content: string) => ({ role: "user" as const, content });
  const a = (content: string) => ({ role: "assistant" as const, content });

  it("accepts alternating turns ending with a question", () => {
    expect(
      tutorRequestSchema.safeParse({ locale: "ar", messages: [q("ما هو المشروع؟"), a("..."), q("مثال؟")] })
        .success,
    ).toBe(true);
  });
  it("rejects a conversation that ends with the tutor, or starts with it", () => {
    expect(tutorRequestSchema.safeParse({ messages: [q("x"), a("y")] }).success).toBe(false);
    expect(tutorRequestSchema.safeParse({ messages: [a("y"), q("x")] }).success).toBe(false);
  });
  it("rejects injected system turns, empty or oversized questions", () => {
    expect(tutorRequestSchema.safeParse({ messages: [{ role: "system", content: "x" }] }).success).toBe(
      false,
    );
    expect(tutorRequestSchema.safeParse({ messages: [q("   ")] }).success).toBe(false);
    expect(tutorRequestSchema.safeParse({ messages: [q("x".repeat(TUTOR_MAX_CHARS + 1))] }).success).toBe(
      false,
    );
  });
  it("caps the number of turns and the total size", () => {
    const many = Array.from({ length: TUTOR_MAX_TURNS + 1 }, (_, i) => (i % 2 ? a("a") : q("q")));
    expect(tutorRequestSchema.safeParse({ messages: many }).success).toBe(false);
    const big = Array.from({ length: 7 }, (_, i) => (i % 2 ? a("b".repeat(4000)) : q("c".repeat(4000))));
    expect(tutorRequestSchema.safeParse({ messages: big }).success).toBe(false);
  });
  it("falls back to Arabic for an unknown locale", () => {
    const r = tutorRequestSchema.parse({ locale: "fr", messages: [q("x")] });
    expect(r.locale).toBe("ar");
  });
  it("trims history to the newest turns, starting with a question", () => {
    const turns = Array.from({ length: 25 }, (_, i) => (i % 2 ? a(`a${i}`) : q(`q${i}`)));
    const kept = trimHistory(turns);
    expect(kept.length).toBeLessThanOrEqual(TUTOR_MAX_TURNS);
    expect(kept[0].role).toBe("user");
    expect(kept.at(-1)?.content).toBe("q24");
  });
});

describe("tutor prompt", () => {
  it("states that Aldaleel is not PMI and that the tutor doesn't know platform records", () => {
    expect(TUTOR_SYSTEM).toMatch(/not PMI/);
    expect(TUTOR_SYSTEM).toMatch(/do not know the platform's prices/);
  });
});

describe("rating form", () => {
  it("accepts 1 to 5 and trims the comment", () => {
    const r = ratingSchema.parse({
      enrollment_id: "6f1c3c1e-8a7b-4c39-9f43-2d1f0a5b7e10",
      rating: "4",
      comment: "  good ",
    });
    expect(r).toMatchObject({ rating: 4, comment: "good" });
    expect(
      ratingSchema.safeParse({ enrollment_id: "6f1c3c1e-8a7b-4c39-9f43-2d1f0a5b7e10", rating: "6" }).success,
    ).toBe(false);
    expect(ratingSchema.safeParse({ enrollment_id: "6f1c3c1e-8a7b-4c39-9f43-2d1f0a5b7e10" }).success).toBe(
      false,
    );
  });
});
