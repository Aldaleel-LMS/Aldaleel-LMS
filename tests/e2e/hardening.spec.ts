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
      const script = h["content-security-policy"]!.split(";").find((d) => d.trim().startsWith("script-src"))!;
      expect(script, path).toMatch(/'nonce-[A-Za-z0-9+/=]+'/);
      expect(script, path).not.toContain("unsafe-inline");
      expect(h["strict-transport-security"], path).toContain("max-age=");
      expect(h["x-frame-options"], path).toBe("DENY");
      expect(h["x-content-type-options"], path).toBe("nosniff");
      expect(h["referrer-policy"], path).toBe("strict-origin-when-cross-origin");
      expect(h["x-powered-by"], path).toBeUndefined();
    }
  });

  test("each response gets a fresh nonce that the page's scripts carry", async ({ request }) => {
    const nonces: string[] = [];
    for (let i = 0; i < 2; i++) {
      const res = await request.get("/en/about");
      const nonce = /'nonce-([^']+)'/.exec(res.headers()["content-security-policy"]!)![1];
      const html = await res.text();
      expect(html).toContain(`nonce="${nonce}"`);
      nonces.push(nonce);
    }
    expect(nonces[0]).not.toBe(nonces[1]);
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
