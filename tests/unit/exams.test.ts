import { describe, expect, it } from "vitest";
import { formatClock, remainingMs } from "@/lib/exams/timer";
import { examWindow } from "@/lib/exams/window";
import { answerSchema, examQuestionsSchema, examSchema, questionSchema } from "@/lib/validation/exams";
import { isoToLibyaLocal, libyaLocalToIso } from "@/lib/validation/enrollment";

const id = "6f1c3c1e-8a7b-4c39-9f43-2d1f0a5b7e10";
const issues = (r: { success: boolean; error?: { issues: { path: PropertyKey[]; message: string }[] } }) =>
  Object.fromEntries((r.error?.issues ?? []).map((i) => [i.path.join("."), i.message]));

describe("exam timer", () => {
  it("counts down to zero and never below", () => {
    const deadline = "2027-01-10T10:00:00.000Z";
    expect(remainingMs(deadline, Date.parse("2027-01-10T09:59:00.000Z"))).toBe(60_000);
    expect(remainingMs(deadline, Date.parse("2027-01-10T10:01:00.000Z"))).toBe(0);
  });
  it("formats the clock and rounds up", () => {
    expect(formatClock(0)).toBe("00:00");
    expect(formatClock(1)).toBe("00:01");
    expect(formatClock(65_000)).toBe("01:05");
    expect(formatClock(3_909_000)).toBe("1:05:09");
  });
  it("tells whether an exam is open", () => {
    const now = Date.parse("2027-01-10T10:00:00Z");
    expect(examWindow(null, null, now)).toBe("open");
    expect(examWindow("2027-01-11T00:00:00Z", null, now)).toBe("upcoming");
    expect(examWindow(null, "2027-01-10T10:00:00Z", now)).toBe("closed");
  });
});

describe("exam schemas", () => {
  it("needs the question in at least one language", () => {
    expect(issues(questionSchema.safeParse({ stem_ar: " ", stem_en: "" })).stem_ar).toBe("required");
    expect(questionSchema.safeParse({ stem_en: "What is a WBS?", difficulty: "hard" }).success).toBe(true);
    expect(issues(questionSchema.safeParse({ stem_en: "Q", difficulty: "extreme" })).difficulty).toBe(
      "invalid",
    );
  });
  it("reads an answer's correct box", () => {
    const r = answerSchema.safeParse({ question_id: id, label_en: "A", is_correct: "on" });
    expect(r.success && r.data).toMatchObject({ is_correct: true, label_ar: null, sort_order: 0 });
  });
  it("validates exam settings", () => {
    const base = {
      course_id: id,
      title_ar: "أ",
      title_en: "A",
      type: "practice",
      status: "draft",
      pass_score: "70",
    };
    const ok = examSchema.safeParse({ ...base, duration_min: "90", shuffle_questions: "on" });
    expect(ok.success && ok.data).toMatchObject({
      duration_min: 90,
      pass_score: 70,
      shuffle_questions: true,
      allow_review: false,
      group_id: null,
    });
    expect(issues(examSchema.safeParse({ ...base, pass_score: "" })).pass_score).toBe("required");
    expect(issues(examSchema.safeParse({ ...base, pass_score: "120" })).pass_score).toBe("number");
    const dates = examSchema.safeParse({
      ...base,
      opens_at: "2027-01-10T10:00",
      closes_at: "2027-01-10T09:00",
    });
    expect(issues(dates).closes_at).toBe("dateOrder");
  });
  it("needs at least one question to add", () => {
    expect(issues(examQuestionsSchema.safeParse({ exam_id: id, question_ids: [] })).question_ids).toBe(
      "required",
    );
  });
  it("round-trips Libya time for datetime inputs", () => {
    expect(isoToLibyaLocal(libyaLocalToIso("2027-01-10T09:30"))).toBe("2027-01-10T09:30");
    expect(isoToLibyaLocal(null)).toBe("");
  });
});
