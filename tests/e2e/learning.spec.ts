import { expect, test } from "./fixtures";

test("a signed-out visitor is sent to sign in from a course player", async ({ page }) => {
  await page.goto("/ar/learn/courses/view/?slug=any-course");
  await expect(page).toHaveURL(
    /\/ar\/auth\/login\/\?next=%2Far%2Flearn%2Fcourses%2Fview%3Fslug%3Dany-course$/,
  );
});

for (const path of [
  "/en/learn/exams",
  "/ar/learn/exams/attempt/?attemptId=6f1c3c1e-8a7b-4c39-9f43-2d1f0a5b7e10",
]) {
  test(`a signed-out visitor is sent to sign in from ${path}`, async ({ page }) => {
    await page.goto(path);
    await expect(page).toHaveURL(/\/auth\/login\/\?next=/);
  });
}
