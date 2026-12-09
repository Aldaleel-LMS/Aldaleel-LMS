import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "./fixtures";

const PUBLIC_PAGES = [
  "/ar/",
  "/en/",
  "/ar/courses",
  "/en/courses",
  "/ar/corporate",
  "/en/contact",
  "/ar/verify",
  "/en/auth/login",
  "/ar/auth/register",
  "/en/about",
];

test.describe("content security policy (meta tag; GitHub Pages sends no headers)", () => {
  test("every page carries a restrictive policy", async ({ page }) => {
    for (const path of ["/ar/", "/en/auth/login/", "/ar/verify/"]) {
      await page.goto(path);
      const csp =
        (await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute("content")) ?? "";
      expect(csp, path).toContain("object-src 'none'");
      expect(csp, path).toContain("base-uri 'self'");
      expect(csp, path).not.toContain("unsafe-eval");
      expect(csp, path).toContain("connect-src 'self' https://");
    }
  });
});

for (const path of PUBLIC_PAGES) {
  test(`${path} has no console errors and no WCAG 2.2 AA violations`, async ({ page }) => {
    const errors: string[] = [];
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(path, { waitUntil: "networkidle" });
    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();
    const summary = results.violations.map(
      (v) =>
        `${v.id} (${v.impact}): ${v.nodes
          .map((n) => n.target.join(" "))
          .slice(0, 3)
          .join(" | ")}`,
    );
    expect(summary, `${path} accessibility`).toEqual([]);
    // The sandbox and CI have no Supabase connection, so failed data requests are expected.
    const real = errors.filter((e) => !/Failed to load resource|placeholder\.supabase|fetch failed/i.test(e));
    expect(real, `${path} console`).toEqual([]);
  });
}
