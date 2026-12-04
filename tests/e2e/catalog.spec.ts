import { expect, test } from "@playwright/test";

// The catalog is empty until the company adds content: every public page must
// show an honest empty state, never placeholder programs, prices or articles.

const emptyPages: [string, string, string][] = [
  ["/en/programs", "Training programs", "No programs published yet."],
  ["/ar/programs", "البرامج التدريبية", ""],
  ["/en/knowledge", "Knowledge centre", "No articles published yet."],
  ["/en/news", "News", "No articles published yet."],
  ["/en/about", "About us", "The company will add this page's content soon."],
  ["/en/faq", "Frequently asked questions", "The company will add this page's content soon."],
];

for (const [path, heading, empty] of emptyPages) {
  test(`${path} renders with an empty state`, async ({ page }) => {
    const res = await page.goto(path);
    expect(res?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1 })).toContainText(heading);
    if (empty) await expect(page.getByText(empty)).toBeVisible();
  });
}

test("certification tracks page carries the PMI disclaimer", async ({ page }) => {
  await page.goto("/en/certifications");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Certification tracks");
  await expect(page.getByText(/awarded by the Project Management Institute/)).toBeVisible();
});

// These read the seeded tracks, so they need a reachable Supabase project
// (CI builds against a placeholder). Run with E2E_LIVE_DATA=1.
test.describe("with live data", () => {
  test.skip(!process.env.E2E_LIVE_DATA, "needs a reachable Supabase project");

  test("the four PMI tracks are listed", async ({ page }) => {
    await page.goto("/en/certifications");
    for (const code of ["PMP", "CAPM", "PMI-RMP", "PMI-ACP"]) {
      await expect(page.getByRole("link", { name: new RegExp(code) }).first()).toBeVisible();
    }
  });

  test("a track page shows no invented programs", async ({ page }) => {
    await page.goto("/en/certifications/PMP");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Project Management Professional");
    await expect(page.getByText("No programs published for this track yet.")).toBeVisible();
  });
});

test("unknown catalog slugs are 404", async ({ page }) => {
  for (const path of ["/en/programs/does-not-exist", "/en/courses/does-not-exist", "/en/news/nope"]) {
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
