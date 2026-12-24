import { describe, expect, it } from "vitest";
import { newAnswers } from "@/lib/exams/new-answers";

describe("answers of a new question", () => {
  it("keeps the filled rows in order and reads the single-choice radio", () => {
    const rows = newAnswers({ a0_label_en: "A", a1_label_en: " ", a2_label_ar: "ج", correct_one: "2" }, "single");
    expect(rows?.map((r) => [r.label_en ?? r.label_ar, r.is_correct, r.sort_order])).toEqual([
      ["A", false, 1],
      ["ج", true, 2],
    ]);
  });
  it("needs both sides of a pair", () => {
    expect(newAnswers({ a0_label_en: "A" }, "matching")).toBeNull();
    expect(newAnswers({ a0_label_en: "A", a0_match_en: "1" }, "matching")?.[0].is_correct).toBe(true);
  });
  it("needs a valid rectangle for point and click", () => {
    expect(newAnswers({ a0_label_en: "Area 1" }, "point_click")).toBeNull();
    expect(newAnswers({ a0_label_en: "Area 1", a0_area: "1,2,3,4", a0_correct: "on" }, "point_click")).toHaveLength(1);
  });
});
