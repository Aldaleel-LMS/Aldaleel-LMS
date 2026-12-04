import { expect, test } from "./fixtures";

const ID = "6f1c3c1e-8a7b-4c39-9f43-2d1f0a5b7e10";

for (const path of [
  "/ar/trainer",
  "/en/trainer/groups",
  `/ar/trainer/groups/view/?id=${ID}`,
  "/en/trainer/sessions",
  `/ar/trainer/sessions/view/?id=${ID}`,
  "/en/trainer/materials",
  "/ar/trainer/reports",
  "/en/trainer/questions/new",
]) {
  test(`a signed-out visitor is sent to sign in from ${path}`, async ({ page }) => {
    await page.goto(path);
    await expect(page).toHaveURL(/\/auth\/login\/\?next=/);
  });
}
