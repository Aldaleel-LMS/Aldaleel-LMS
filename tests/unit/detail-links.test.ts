import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// The site is a static export: there are no dynamic route segments, and detail
// pages read their id from the query string. A link to anything else is a 404.
const APP = "src/app/[locale]";
const GROUPS = ["(portal)", "(site)"];
const LINK = /\/((?:[a-z-]+\/)*(?:view|edit|lesson|group|attempt|result|preview))\/?\?([A-Za-z]+)=/g;

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name).replaceAll("\\", "/");
    if (statSync(path).isDirectory()) return sources(path);
    return /\.tsx?$/.test(name) ? [path] : [];
  });
}

/** Route (without locale and group) → source of its page.tsx. */
const PAGES = new Map(
  GROUPS.flatMap((group) =>
    sources(`${APP}/${group}`)
      .filter((file) => file.endsWith("/page.tsx"))
      .map((file) => [
        file.slice(`${APP}/${group}/`.length, -"/page.tsx".length),
        readFileSync(file, "utf8"),
      ]),
  ),
);

describe("links to detail pages", () => {
  it("point at an existing page and a parameter it reads", () => {
    const broken: string[] = [];
    for (const file of sources("src")) {
      const text = readFileSync(file, "utf8");
      for (const match of text.matchAll(LINK)) {
        const [, path = "", param = ""] = match;
        const route = path.replace(/^(ar|en)\//, ""); // hreflang alternates carry the locale
        // After `${base}` or `${section}` only the end of the route is known.
        const partial = text[match.index - 1] === "}";
        const found = [...PAGES].some(
          ([page, source]) =>
            (page === route || (partial && page.endsWith(`/${route}`))) && source.includes(`"${param}"`),
        );
        if (!found) broken.push(`${file}: /${path}?${param}=`);
      }
    }
    expect(broken).toEqual([]);
  });

  it("never put an id in the path", () => {
    // e.g. `/knowledge/${slug}` or `/admin/questions/${id}`
    const PATH_ID =
      /\/(?:\$\{(?:base|section)\}|knowledge|news|programs|courses|certifications|questions)\/\$\{[^}]*(?:slug|id|code)\}/;
    expect(sources("src").filter((file) => PATH_ID.test(readFileSync(file, "utf8")))).toEqual([]);
  });
});
