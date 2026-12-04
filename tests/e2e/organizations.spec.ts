import { expect, test } from "@playwright/test";

const ID = "6f1c3c1e-8a7b-4c39-9f43-2d1f0a5b7e10";

for (const path of [
  "/ar/org",
  "/en/org/employees",
  "/ar/org/employees?tab=untrained",
  "/en/org/courses",
  "/ar/org/reports",
  "/en/admin/organizations",
  `/ar/admin/organizations/${ID}`,
]) {
  test(`a signed-out visitor is sent to sign in from ${path}`, async ({ page }) => {
    await page.goto(path);
    await expect(page).toHaveURL(/\/auth\/login\?next=/);
  });
}

test("the report download sends a signed-out visitor to sign in", async ({ request }) => {
  const res = await request.get(`/ar/org/reports/export?org=${ID}`, { maxRedirects: 0 });
  expect(res.status()).toBe(307);
  expect(res.headers().location).toMatch(/\/ar\/auth\/login\?next=/);
});

test("the quotation form has an anchor for organization managers", async ({ page }) => {
  await page.goto("/en/corporate#quote");
  await expect(page.locator("#quote")).toBeVisible();
});
