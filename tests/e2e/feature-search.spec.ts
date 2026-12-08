import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "./fixtures";

test("Ctrl+K opens feature search and Enter opens the result (Arabic)", async ({ page }) => {
  await page.goto("/ar");
  await expect(page.getByTestId("feature-search-open")).toBeVisible();
  await page.keyboard.press("Control+k");
  const dialog = page.getByTestId("feature-search");
  await expect(dialog).toBeVisible();
  const input = dialog.getByRole("combobox");
  await expect(input).toBeFocused();
  await input.fill("التحقق من شهاده");
  await expect(dialog.getByRole("option").first()).toHaveText(/التحقق من شهادة/);
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/ar\/verify\/$/);
  await expect(dialog).toBeHidden();
});

test("visitors never see portal features, and an empty search says so", async ({ page }) => {
  await page.goto("/en");
  await page.getByTestId("feature-search-open").click();
  const dialog = page.getByTestId("feature-search");
  await expect(dialog.getByRole("option", { name: /Sign in/ })).toBeVisible();
  await dialog.getByRole("combobox").fill("Supabase");
  await expect(dialog.getByRole("option")).toHaveCount(0);
  await expect(dialog).toContainText("No feature matches");
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
});

test("English words find pages from the Arabic interface", async ({ page }) => {
  await page.goto("/ar");
  await page.getByTestId("feature-search-open").click();
  const dialog = page.getByTestId("feature-search");
  await dialog.getByRole("combobox").fill("faq");
  await expect(dialog.getByRole("option").first()).toHaveText(/الأسئلة الشائعة/);
});

test("feature search dialog has no accessibility violations", async ({ page }) => {
  await page.goto("/ar");
  await page.getByTestId("feature-search-open").click();
  await expect(page.getByTestId("feature-search")).toBeVisible();
  const results = await new AxeBuilder({ page }).include('[data-testid="feature-search"]').analyze();
  expect(results.violations).toEqual([]);
});
