import { describe, expect, it } from "vitest";
import { courseLogoUrl, isCourseLogoPath, newCourseLogoPath } from "@/lib/catalog/course-logos";
import { buildCourseLogoLookup } from "@/lib/catalog/course-logo-lookup";

const ID = "3f1c2b9e-1111-4a2b-9c3d-123456789abc";

describe("course logo paths", () => {
  it("names a new upload inside the course's folder, by type", () => {
    expect(newCourseLogoPath(ID, "image/png", 1765458000000)).toBe(`${ID}/1765458000000.png`);
    expect(newCourseLogoPath(ID, "image/jpeg", 1)).toBe(`${ID}/1.jpg`);
    expect(newCourseLogoPath(ID, "image/svg+xml")).toBeNull();
    expect(newCourseLogoPath("not-a-uuid", "image/png")).toBeNull();
  });

  it("builds a public URL only for a valid path", () => {
    expect(courseLogoUrl(`${ID}/1.png`)).toMatch(
      /\/storage\/v1\/object\/public\/course-logos\/3f1c2b9e-.*\/1\.png$/,
    );
    expect(courseLogoUrl(null)).toBeNull();
    expect(courseLogoUrl("../x.png")).toBeNull();
    expect(isCourseLogoPath(`${ID}/a b.png`)).toBe(false);
  });
});

describe("course logo lookup", () => {
  const lookup = buildCourseLogoLookup([
    {
      id: ID,
      slug: "pmp-preparation",
      title_ar: "التحضير لشهادة PMP",
      title_en: "PMP Exam Preparation",
      logo_path: `${ID}/1.png`,
    },
  ]);

  it("finds a course by id, slug or either title", () => {
    expect(lookup.find({ id: ID })?.logo_path).toBe(`${ID}/1.png`);
    expect(lookup.find({ slug: "pmp-preparation" })?.slug).toBe("pmp-preparation");
    expect(lookup.find({ title: "  pmp exam   preparation " })?.slug).toBe("pmp-preparation");
    expect(lookup.find({ title: "التحضير لشهادة PMP" })?.slug).toBe("pmp-preparation");
    expect(lookup.find({ title: "Unknown" })).toBeUndefined();
  });
});

describe("official course logos", () => {
  it("has the owner's file for each of the five courses, and nothing for others", async () => {
    const { officialCourseLogoUrl } = await import("@/lib/catalog/course-logos");
    const { COURSE_DEFINITIONS } = await import("@/lib/admin/course-definitions");
    const fs = await import("node:fs");
    for (const d of COURSE_DEFINITIONS) {
      const url = officialCourseLogoUrl(d.slug);
      expect(url).toMatch(/\/brand\/courses\//);
      expect(fs.existsSync(`public${url!.replace(process.env.NEXT_PUBLIC_BASE_PATH ?? "", "")}`)).toBe(true);
    }
    expect(officialCourseLogoUrl("made-up")).toBeNull();
  });
});
