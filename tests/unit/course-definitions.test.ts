import { describe, expect, it } from "vitest";
import { applyCourseDefinition, COURSE_DEFINITIONS } from "@/lib/admin/course-definitions";

const base = {
  slug: "pmp-preparation",
  title_ar: "typed",
  title_en: "typed",
  objectives_ar: "posted",
  objectives_en: null,
  prerequisites_ar: null,
  prerequisites_en: "kept",
};

describe("course definitions", () => {
  it("has unique slugs in the slug format", () => {
    const slugs = COURSE_DEFINITIONS.map((d) => d.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const s of slugs) expect(s).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
  });

  it("refuses a new course that names no definition", () => {
    expect(applyCourseDefinition({ ...base, slug: "made-up" }, true)).toBeNull();
  });

  it("fills a new course from its definition, ignoring posted texts", () => {
    const out = applyCourseDefinition(base, true)!;
    const def = COURSE_DEFINITIONS[0]!;
    expect(out.title_ar).toBe(def.title_ar);
    expect(out.title_en).toBe(def.title_en);
    expect(out.objectives_ar).toBe(def.objectives_ar || null);
    expect(out.prerequisites_en).toBe(def.prerequisites_en || null);
  });

  it("keeps an existing course's objectives and requirements", () => {
    const out = applyCourseDefinition(base, false)!;
    expect(out.objectives_ar).toBe("posted");
    expect(out.prerequisites_en).toBe("kept");
    expect(out.title_en).toBe(COURSE_DEFINITIONS[0]!.title_en);
  });

  it("leaves an existing course without a definition as posted", () => {
    const legacy = { ...base, slug: "old-course" };
    expect(applyCourseDefinition(legacy, false)).toEqual(legacy);
  });
});
