import { expect, test } from "./fixtures";

const ID = "6f1c3c1e-8a7b-4c39-9f43-2d1f0a5b7e10";

for (const path of [
  "/en/admin/my-groups",
  `/ar/admin/my-groups/view/?id=${ID}`,
  "/en/admin/sessions",
  `/ar/admin/sessions/view/?id=${ID}`,
  "/en/admin/materials",
  "/ar/admin/reports",
  "/en/admin/questions/new",
]) {
  test(`a signed-out visitor is sent to sign in from ${path}`, async ({ page }) => {
    await page.goto(path);
    await expect(page).toHaveURL(/\/auth\/login\/\?next=/);
  });
}

// The old trainer portal addresses still lead somewhere (they redirect into the admin dashboard).
for (const path of ["/ar/trainer", `/en/trainer/groups/view/?id=${ID}`, "/ar/trainer/questions"]) {
  test(`the old trainer address ${path} still asks a signed-out visitor to sign in`, async ({ page }) => {
    await page.goto(path);
    await expect(page).toHaveURL(/\/auth\/login\/\?next=/);
  });
}
