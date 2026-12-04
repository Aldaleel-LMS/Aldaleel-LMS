import { expect, test } from "@playwright/test";

test("a signed-out visitor is sent to sign in from a course player", async ({ page }) => {
  await page.goto("/ar/learn/courses/any-course");
  await expect(page).toHaveURL(/\/ar\/auth\/login\?next=%2Far%2Flearn%2Fcourses%2Fany-course$/);
});

test("preview pages for unknown courses or malformed lesson ids are 404", async ({ page }) => {
  for (const path of [
    "/en/courses/does-not-exist/preview/6f1c3c1e-8a7b-4c39-9f43-2d1f0a5b7e10",
    "/ar/courses/does-not-exist/preview/not-a-uuid",
  ]) {
    const res = await page.goto(path);
    expect(res?.status()).toBe(404);
  }
});

for (const path of ["/en/learn/exams", "/ar/learn/exams/attempt/6f1c3c1e-8a7b-4c39-9f43-2d1f0a5b7e10"]) {
  test(`a signed-out visitor is sent to sign in from ${path}`, async ({ page }) => {
    await page.goto(path);
    await expect(page).toHaveURL(/\/auth\/login\?next=/);
  });
}
