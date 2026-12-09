import { expect, test as base } from "@playwright/test";

/**
 * The site is static and talks to Supabase straight from the browser. These tests run
 * without network access to the real project, so Supabase answers as an empty, signed-out
 * database. (Live-data flows are checked by hand against the real project.)
 */
export const test = base.extend({
  page: async ({ page }, provide) => {
    await page.route(/\.supabase\.co\/(rest|auth|functions)\/v1\//, async (route) => {
      const req = route.request();
      const url = req.url();
      const headers = {
        "access-control-allow-origin": "*",
        "access-control-allow-headers": "*",
        "access-control-expose-headers": "content-range",
      };
      if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers });
      if (url.includes("/auth/v1/")) {
        return route.fulfill({
          status: 401,
          headers,
          contentType: "application/json",
          body: JSON.stringify({ code: 401, msg: "no session" }),
        });
      }
      if ((req.headers()["accept"] ?? "").includes("vnd.pgrst.object")) {
        return route.fulfill({
          status: 406,
          headers,
          contentType: "application/json",
          body: JSON.stringify({ code: "PGRST116", message: "no rows", details: null, hint: null }),
        });
      }
      return route.fulfill({
        status: 200,
        headers: { ...headers, "content-range": "*/0" },
        contentType: "application/json",
        body: "[]",
      });
    });
    await provide(page);
  },
});

export { expect };
