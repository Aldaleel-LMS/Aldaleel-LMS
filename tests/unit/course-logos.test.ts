import { describe, expect, it } from "vitest";
import { courseLogo, courseLogoSrc } from "@/lib/catalog/course-logos";
import { COURSE_DEFINITIONS } from "@/lib/admin/course-definitions";

describe("course logos", () => {
  it("gives every defined course its own badge", () => {
    const marks = COURSE_DEFINITIONS.map((d) => courseLogo(d.slug).mark);
    expect(marks).toEqual(["PMP", "RMP", "ACP", "CAPM", "MSP"]);
  });

  it("builds a badge from the slug for an unknown course", () => {
    expect(courseLogo("risk-basics-course").mark).toBe("RBC");
  });

  it("has no image until a file is set", () => {
    expect(courseLogoSrc(courseLogo("pmp-preparation"))).toBeNull();
    expect(courseLogoSrc({ mark: "X", tone: "brand", file: "x.png" })).toMatch(/\/brand\/courses\/x\.png$/);
  });
});
