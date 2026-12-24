import { expect, test } from "./fixtures";

test("root redirects to Arabic, RTL by default", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/ar\/$/);
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.locator("html")).toHaveAttribute("lang", "ar");
});

test("English is LTR", async ({ page }) => {
  await page.goto("/en");
  await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("project management");
});

test("language switch keeps the current page", async ({ page }) => {
  await page.goto("/ar/auth/login");
  await page.getByTestId("locale-switcher").click();
  await expect(page).toHaveURL(/\/en\/auth\/login\/$/);
  await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
  await page.getByTestId("locale-switcher").click();
  await expect(page).toHaveURL(/\/ar\/auth\/login\/$/);
});

for (const portal of ["admin", "account"]) {
  test(`signed-out visitor is sent to sign in from /${portal}`, async ({ page }) => {
    await page.goto(`/en/${portal}`);
    await expect(page).toHaveURL(new RegExp(`/en/auth/login/\\?next=%2Fen%2F${portal}$`));
  });
}

test("home shows empty states, never invented courses", async ({ page }) => {
  await page.goto("/ar");
  await expect(
    page.getByRole("heading", { name: "كن أول من يعرف بموعد إطلاق برامجنا التدريبية القادمة." }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "سجّل اهتمامي" })).toBeVisible();
});

test("register form validates on the server", async ({ page }) => {
  await page.goto("/en/auth/register");
  await page.getByLabel("Email").fill("not-an-email");
  await page.getByLabel("Password").fill("short");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText("Enter a valid email address.")).toBeVisible();
  await expect(page.getByText("Password must be at least 8 characters.")).toBeVisible();
  await expect(page.getByText("Enter your full name.")).toBeVisible();
});

test("login rejects an off-site next parameter", async ({ page }) => {
  await page.goto("/en/auth/login?next=//evil.com");
  await expect(page.locator('input[name="next"]')).toHaveValue("/en/account");
});

test("confirm link without a token goes back to sign in with an error", async ({ page }) => {
  await page.goto("/en/auth/confirm/?next=/en/account");
  await expect(page).toHaveURL(/\/en\/auth\/login\/\?error=link$/);
  await expect(page.getByText("This link is invalid or has expired.")).toBeVisible();
});

test("unknown pages return 404 in the right language", async ({ page }) => {
  const res = await page.goto("/en/does-not-exist/");
  expect(res?.status()).toBe(404);
  await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
});

test("portals are excluded from robots", async ({ request }) => {
  const body = await (await request.get("/robots.txt")).text();
  expect(body).toContain("Disallow: /ar/admin");
  expect(body).toContain("Disallow: /en/account");
});

test("no horizontal scroll", async ({ page }) => {
  for (const path of ["/ar", "/en", "/ar/auth/register"]) {
    await page.goto(path);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, path).toBeLessThanOrEqual(0);
  }
});

test("About page shows the PMI seal and certificate", async ({ page }) => {
  // Fixed date inside the authorization period, so the test does not expire with the certificate.
  await page.clock.setFixedTime(new Date("2026-12-05T10:00:00Z"));
  await page.goto("/en/about");
  await expect(page.getByRole("img", { name: "PMI Authorized Training Partner seal" }).first()).toBeVisible();
  await expect(page.getByRole("img", { name: /PMI certificate authorizing/ })).toBeVisible();
});

test("course interest can be submitted", async ({ page }) => {
  const course = { id: "1", slug: "pmp-preparation", title_ar: "PMP", title_en: "PMP Exam Preparation" };
  await page.route(/\/rest\/v1\/courses\?/, (route) =>
    route.fulfill({ headers: { "access-control-allow-origin": "*" }, json: [course] }),
  );
  await page.goto("/en");
  const form = page.locator("#register");
  await form.getByLabel("Full name").fill("Test Learner");
  await form.getByLabel("Email").fill("learner@example.com");
  await form.getByLabel("WhatsApp or mobile number").fill("+218910000000");
  await form.getByLabel("Course", { exact: true }).selectOption("pmp-preparation");
  await form.getByRole("checkbox").check();
  await form.getByRole("button", { name: "Register my interest" }).click();
  await expect(page.getByText("Your interest is registered.")).toBeVisible();
});

test("a link to #register lands on the interest form", async ({ page }) => {
  await page.goto("/en/#register");
  const heading = page.locator("#register-title");
  await expect(heading).toBeInViewport();
  // The sticky header must not cover the form's heading.
  await expect
    .poll(() =>
      heading.evaluate(
        (el) =>
          el.getBoundingClientRect().top - document.querySelector("header")!.getBoundingClientRect().bottom,
      ),
    )
    .toBeGreaterThanOrEqual(0);
});

test("the desktop header fits on one line", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  for (const path of ["/ar/", "/en/"]) {
    await page.goto(path);
    await expect(page.getByRole("navigation").first()).toBeVisible();
    const height = await page.locator("header").evaluate((el) => el.getBoundingClientRect().height);
    expect(height, path).toBeLessThan(90);
  }
});

test("free learning quiz scores the answers", async ({ page }) => {
  await page.goto("/en/free/");
  const quiz = page.locator("section[aria-labelledby=assessment] form");
  await expect(quiz.locator("fieldset")).toHaveCount(5);
  for (const set of await quiz.locator("fieldset").all()) await set.getByRole("radio").nth(1).check();
  await quiz.getByRole("button", { name: "Check answers" }).click();
  await expect(quiz.getByRole("status")).toHaveText("Your score: 3 of 5");
});

test("the organization portal is gone", async ({ page }) => {
  const res = await page.goto("/en/org");
  expect(res?.status()).toBe(404);
});

test("switching language keeps what the address names", async ({ page }) => {
  await page.goto("/ar/auth/login/?next=%2Far%2Fadmin");
  await page.getByTestId("locale-switcher").click();
  await expect(page).toHaveURL(/\/en\/auth\/login\/\?next=%2Fen%2Fadmin$/);
  await page.goto("/ar/courses/view/?slug=any-course");
  await page.getByTestId("locale-switcher").click();
  await expect(page).toHaveURL(/\/en\/courses\/view\/\?slug=any-course$/);
});
