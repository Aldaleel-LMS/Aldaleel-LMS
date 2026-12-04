import { expect, test } from "@playwright/test";

for (const path of [
  "/ar/admin?from=2026-01-01&to=2026-12-31",
  "/en/admin/audit",
  "/ar/admin/ratings",
  "/en/admin/ai-tutor",
  "/ar/learn/tutor",
  "/en/trainer/tutor",
]) {
  test(`a signed-out visitor is sent to sign in from ${path}`, async ({ page }) => {
    await page.goto(path);
    await expect(page).toHaveURL(/\/auth\/login\?next=/);
  });
}

test("the tutor endpoint refuses requests from another site", async ({ request, baseURL }) => {
  const res = await request.post("/api/tutor", {
    headers: { Origin: "https://evil.example" },
    data: { locale: "en", messages: [{ role: "user", content: "hi" }] },
  });
  expect(res.status()).toBe(403);
  expect(baseURL).toBeTruthy();
});

test("the tutor endpoint needs a signed-in user", async ({ request, baseURL }) => {
  const res = await request.post("/api/tutor", {
    headers: { Origin: new URL(baseURL!).origin },
    data: { locale: "en", messages: [{ role: "user", content: "hi" }] },
  });
  expect(res.status()).toBe(401);
  expect(res.headers()["cache-control"]).toContain("no-store");
});

test("the tutor endpoint only accepts POST", async ({ request }) => {
  const res = await request.get("/api/tutor");
  expect(res.status()).toBe(405);
});
