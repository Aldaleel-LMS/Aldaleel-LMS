import { describe, expect, it } from "vitest";
import { COURSE_DEFINITIONS } from "@/lib/admin/course-definitions";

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
