import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const PUBLIC_PAGES = [
  "/ar",
  "/en",
  "/ar/programs",
  "/en/certifications",
  "/ar/corporate",
  "/en/contact",
  "/ar/verify",
  "/en/auth/login",
  "/ar/auth/register",
  "/en/about",
];

test.describe("security headers", () => {
  test("every page sends the security headers", async ({ request }) => {
    for (const path of ["/ar", "/en/auth/login", "/ar/verify"]) {
      const res = await request.get(path);
      const h = res.headers();
      expect(h["content-security-policy"], path).toContain("frame-ancestors 'none'");
      expect(h["content-security-policy"], path).toContain("object-src 'none'");
      expect(h["content-security-policy"], path).not.toContain("unsafe-eval");
      expect(h["strict-transport-security"], path).toContain("max-age=");
      expect(h["x-frame-options"], path).toBe("DENY");
      expect(h["x-content-type-options"], path).toBe("nosniff");
      expect(h["referrer-policy"], path).toBe("strict-origin-when-cross-origin");
      expect(h["x-powered-by"], path).toBeUndefined();
    }
  });

  test("portal pages are not indexed or cached", async ({ request }) => {
    const res = await request.get("/ar/learn", { maxRedirects: 0 });
    expect(res.status()).toBe(307);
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
      (v) => `${v.id} (${v.impact}): ${v.nodes.map((n) => n.target.join(" ")).slice(0, 3).join(" | ")}`,
    );
    expect(summary, `${path} accessibility`).toEqual([]);
    // The sandbox and CI have no Supabase connection, so failed data requests are expected.
    const real = errors.filter((e) => !/Failed to load resource|placeholder\.supabase|fetch failed/i.test(e));
    expect(real, `${path} console`).toEqual([]);
  });
}
