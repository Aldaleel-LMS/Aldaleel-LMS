import { describe, expect, it } from "vitest";
import { courseSlug } from "@/lib/catalog/course-slug";

describe("courseSlug", () => {
  it("makes a readable address from the English name", () => {
    expect(courseSlug("  PgMP® Exam Preparation ")).toBe("pgmp-exam-preparation");
    expect(courseSlug("دورة")).toBe("course");
    expect(courseSlug("a".repeat(59) + " b")).toBe("a".repeat(59));
  });
});
