import { expect, test } from "./fixtures";

// The catalog is empty until the company adds content: every public page must
// show an honest empty state, never placeholder courses, prices or articles.

const emptyPages: [string, string, string][] = [
  ["/en/courses", "Training courses", "No courses published yet."],
  ["/ar/courses", "الدورات التدريبية", ""],
  ["/en/knowledge", "Knowledge centre", "No articles published yet."],
  ["/en/news", "News", "No articles published yet."],
  ["/en/about", "About us", "The company will add this page's content soon."],
  ["/en/faq", "Frequently asked questions", "Does training guarantee passing?"],
];

for (const [path, heading, empty] of emptyPages) {
  test(`${path} renders with an empty state`, async ({ page }) => {
    const res = await page.goto(path);
    expect(res?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1 })).toContainText(heading);
    if (empty) await expect(page.getByText(empty)).toBeVisible();
  });
}

test("the home page lists whatever courses are published", async ({ page }) => {
  const course = (id: string, title_ar: string) => ({ id, slug: `c-${id}`, title_ar, title_en: title_ar });
  await page.route(/\/rest\/v1\/courses\?/, (route) =>
    route.fulfill({
      headers: { "access-control-allow-origin": "*" },
      json: [course("1", "دورة أولى"), course("2", "دورة مضافة حديثاً")],
    }),
  );
  await page.goto("/ar");
  const names = page.locator('section[aria-labelledby="home-courses"] li');
  await expect(names).toHaveText([/دورة أولى/, /دورة مضافة حديثاً/]);
});

test("unknown catalog slugs are 404", async ({ page }) => {
  for (const path of [
    "/en/programs",
    "/en/programs/does-not-exist",
    "/en/certifications",
    "/en/courses/does-not-exist",
    "/en/news/nope",
  ]) {
    const res = await page.goto(path);
    expect(res?.status()).toBe(404);
  }
});

test("contact form validates on the server", async ({ page }) => {
  await page.goto("/en/contact");
  await page.getByLabel("Full name").fill("A");
  await page.getByLabel("Email").fill("visitor@example.com");
  await page.getByLabel("Message").fill("hi");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByText("This text is too short.")).toHaveCount(2);
  // The visitor's input survives the failed submit.
  await expect(page.getByLabel("Email")).toHaveValue("visitor@example.com");
});

test("a filled honeypot is silently dropped", async ({ page }) => {
  await page.goto("/en/contact");
  await page.getByLabel("Full name").fill("Spam Bot");
  await page.getByLabel("Email").fill("bot@example.com");
  await page.getByLabel("Message").fill("Buy cheap things now please.");
  await page.locator('input[name="website"]').fill("http://spam.example", { force: true });
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByText("Sent. We'll get back to you soon.")).toBeVisible();
});

test("corporate page offers the quotation form", async ({ page }) => {
  await page.goto("/ar/corporate");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.getByRole("button", { name: "اطلب عرض السعر" })).toBeVisible();
});
