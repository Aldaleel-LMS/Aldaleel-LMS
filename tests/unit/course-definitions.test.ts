import { describe, expect, it } from "vitest";
import { applyCourseDefinition, COURSE_DEFINITIONS } from "@/lib/admin/course-definitions";

const base = {
  slug: "pmp-preparation",
  title_ar: "typed",
  title_en: "typed",
  sort_order: 0,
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

  it("lists the five courses in the owner's order, with distinct positions", () => {
    expect(COURSE_DEFINITIONS.map((d) => d.slug)).toEqual([
      "pmp-preparation",
      "pmi-rmp-preparation",
      "pmi-acp-preparation",
      "capm-preparation",
      "microsoft-project",
    ]);
    expect(COURSE_DEFINITIONS.map((d) => d.sort_order)).toEqual([1, 2, 3, 4, 5]);
  });

  it("refuses a new course that names no definition", () => {
    expect(applyCourseDefinition({ ...base, slug: "made-up" }, true)).toBeNull();
  });

  it("fills a new course from its definition, ignoring posted texts", () => {
    const out = applyCourseDefinition(base, true)!;
    const def = COURSE_DEFINITIONS[0]!;
    expect(out.title_ar).toBe(def.title_ar);
    expect(out.title_en).toBe(def.title_en);
    expect(out.sort_order).toBe(def.sort_order);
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

describe("orderByDefinitions", () => {
  it("follows the owner's order, not the database sort_order", async () => {
    const { orderByDefinitions } = await import("@/lib/admin/course-definitions");
    const rows = [
      { slug: "capm-preparation", sort_order: 2 },
      { slug: "extra-course", sort_order: 0 },
      { slug: "pmi-rmp-preparation", sort_order: 3 },
      { slug: "pmp-preparation", sort_order: 1 },
    ];
    expect(orderByDefinitions(rows).map((r) => r.slug)).toEqual([
      "pmp-preparation",
      "pmi-rmp-preparation",
      "capm-preparation",
      "extra-course",
    ]);
  });
});
