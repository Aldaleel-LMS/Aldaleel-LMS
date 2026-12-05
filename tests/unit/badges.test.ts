import { existsSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BADGE_FILES, badgeSrc } from "@/lib/catalog/badges";

describe("badgeSrc", () => {
  it("returns nothing for a program without a certification or a badge", () => {
    expect(badgeSrc(null, "")).toBeNull();
    expect(badgeSrc("CSPP", "")).toBeNull();
  });
  it("builds the path under the site's base path", () => {
    expect(badgeSrc("PGMP", "/Aldaleel-LMS")).toBe("/Aldaleel-LMS/PgMP.png");
  });
  it("names files that exist, with the same letter case", () => {
    expect(existsSync("public")).toBe(true);
    const files = readdirSync("public");
    for (const file of Object.values(BADGE_FILES)) expect(files).toContain(file);
  });
});
