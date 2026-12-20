import { readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { helpFor } from "@/lib/help/content";

const ROOT = join(process.cwd(), "src/app/[locale]/(portal)");

/** Every portal route that has a page.tsx, as a path without the locale. */
function routes(dir: string, base = ""): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) out.push(...routes(full, `${base}/${name}`));
    else if (name === "page.tsx") out.push(base || "/");
  }
  return out;
}

describe("screen help", () => {
  const all = routes(ROOT);

  it("finds the portal routes", () => {
    expect(all.length).toBeGreaterThan(40);
  });

  it.each(all)("%s has help in Arabic and English", (route) => {
    for (const locale of ["ar", "en"]) {
      const entry = helpFor(route, locale);
      expect(entry, `${route} (${locale})`).not.toBeNull();
      expect(entry!.title.length).toBeGreaterThan(1);
      expect(entry!.about.length).toBeGreaterThan(5);
      expect(entry!.steps.length).toBeGreaterThan(0);
    }
  });

  it("uses the screen's own wording before its parent's", () => {
    expect(helpFor("/admin/users", "en")?.title).toBe("Users");
    expect(helpFor("/admin/courses/edit", "en")?.title).toBe("Edit course");
  });

  it("maps trainer screens to their management equivalents", () => {
    expect(helpFor("/trainer/groups", "ar")?.title).toBe("مجموعاتي");
    expect(helpFor("/trainer/questions/new", "en")?.title).toBe("Question bank");
  });
});
