import { expect, test } from "./fixtures";

// The Control Center is admin-only: the admin layout sends signed-out visitors to sign in,
// and the data itself is protected by RLS and the Edge Function's role check.
for (const path of ["/ar/admin/settings/supabase", "/en/admin/settings/supabase"]) {
  test(`a signed-out visitor is sent to sign in from ${path}`, async ({ page }) => {
    await page.goto(path);
    await expect(page).toHaveURL(/\/auth\/login\/\?next=/);
  });
}
