import { expect, test } from "./fixtures";

test("the public verification page has a code form in both languages", async ({ page }) => {
  await page.goto("/ar/verify");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("التحقق من شهادة");
  await expect(page.getByLabel("رمز التحقق")).toBeVisible();
  await page.goto("/en/verify");
  await expect(page.getByLabel("Verification code")).toBeVisible();
});

test("a badly shaped code is explained, a well shaped one opens its result page", async ({ page }) => {
  await page.goto("/en/verify/?code=hello");
  await expect(page.getByText("doesn't look like a verification code")).toBeVisible();
  await page.getByLabel("Verification code").fill("abcd efgh-jklm npqr");
  await page.getByRole("button", { name: "Check" }).click();
  await expect(page).toHaveURL(/\/en\/verify\/result\/\?code=ABCDEFGHJKLMNPQR$/);
});

test("verification results are kept out of search engines", async ({ page }) => {
  await page.goto("/ar/verify/result/?code=ABCDEFGHJKLMNPQR");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  await expect(page.getByTestId("verify-result")).toBeVisible();
});

for (const path of ["/ar/learn/certificates", "/en/admin/certificates"]) {
  test(`a signed-out visitor is sent to sign in from ${path}`, async ({ page }) => {
    await page.goto(path);
    await expect(page).toHaveURL(/\/auth\/login\/\?next=/);
  });
}
