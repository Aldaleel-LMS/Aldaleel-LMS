import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";

const settings = (page: Page, values: Record<string, string>) =>
  page.route(/\/rest\/v1\/site_settings/, (route) =>
    route.fulfill({
      status: 200,
      headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*" },
      contentType: "application/json",
      body: JSON.stringify(Object.entries(values).map(([key, v]) => ({ key, value_ar: v, value_en: v }))),
    }),
  );

test("maintenance replaces the site for visitors but leaves sign-in open", async ({ page }) => {
  await settings(page, { "platform.maintenance": "on", "platform.maintenance_message": "Back on Sunday" });
  await page.goto("/ar");
  await expect(page.getByRole("heading", { name: "المنصة تحت الصيانة" })).toBeVisible();
  await expect(page.getByText("Back on Sunday")).toBeVisible();
  await page.getByRole("link", { name: "دخول الإدارة" }).click();
  await expect(page.locator('input[type="password"]')).toBeVisible();
});

test("saved colours, sizes, sections and the announcement reach the page", async ({ page }) => {
  await settings(page, {
    "theme.brand": "#225da0",
    "theme.text_size": "16",
    "home.faq": "off",
    "platform.announcement": "on",
    "platform.announcement_text": "Hello all",
  });
  await page.goto("/en");
  await expect(page.getByText("Hello all")).toBeVisible();
  await expect(page.locator("#home-faq")).toHaveCount(0);
  const look = () =>
    page.evaluate(() => {
      const s = getComputedStyle(document.documentElement);
      return [s.getPropertyValue("--color-brand").trim(), getComputedStyle(document.body).fontSize];
    });
  await expect.poll(look).toEqual(["#225da0", "21.3333px"]);
});
