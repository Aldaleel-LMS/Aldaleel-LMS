import { expect, test } from "./fixtures";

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
    await expect(page).toHaveURL(/\/auth\/login\/\?next=/);
  });
}
