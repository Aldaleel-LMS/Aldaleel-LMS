import { describe, expect, it } from "vitest";
import { moduleSchema } from "@/lib/validation/catalog";

describe("module titles", () => {
  it("copies the only title to the other language", () => {
    const ar = moduleSchema.parse({ title_ar: " مقدمة ", title_en: "", sort_order: "1" });
    expect(ar).toMatchObject({ title_ar: "مقدمة", title_en: "مقدمة", sort_order: 1 });
    const en = moduleSchema.parse({ title_ar: "", title_en: "Intro" });
    expect(en).toMatchObject({ title_ar: "Intro", title_en: "Intro", sort_order: 0 });
  });

  it("still needs one title", () => {
    const r = moduleSchema.safeParse({ title_ar: "  ", title_en: "" });
    expect(r.success).toBe(false);
    expect(r.error?.issues.map((i) => i.path[0])).toEqual(["title_ar", "title_en"]);
  });
});
