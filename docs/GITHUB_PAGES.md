# Hosting on GitHub Pages (static version)

The site is exported as plain static files (`next build` → `out/`) and published by the
workflow `.github/workflows/pages.yml`. Supabase stays the backend; Row Level Security is the
protection. There is no Vercel or Node server.

## How it works
- The pages of the original app still run as written (async "server" components), but in the
  visitor's browser. See `src/lib/runtime/` (JSX runtime, `staticPage`, `revalidatePath` shim).
- Dynamic routes became query-string pages: `/ar/learn/courses/view/?slug=…`, `…/edit/?id=…`.
- Server-only work moved to Supabase Edge Functions: `supabase/functions/tutor` (AI tutor) and
  `supabase/functions/send-email` (notification emails). The CSV export is built in the browser.
- Email confirmation links land on `/{locale}/auth/confirm/` (a client page).

## One-time setup (owner)
1. Repository → Settings → Pages → Source: **GitHub Actions**.
2. Supabase → Authentication → URL Configuration: Site URL
   `https://<owner>.github.io/<repo>` and Redirect URLs `https://<owner>.github.io/<repo>/**`.
3. Optional repository variables (Settings → Secrets and variables → Actions → Variables):
   `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (defaults point at the
   project), `NEXT_PUBLIC_TUTOR_ENABLED=true` (after step 4), and for a custom domain
   `NEXT_PUBLIC_SITE_URL` + empty `NEXT_PUBLIC_BASE_PATH`.
4. Edge Functions (not deployed by CI): `supabase functions deploy tutor send-email supabase-usage`, then
   `supabase secrets set AI_PROVIDER_API_KEY=… AI_TUTOR_MODEL=… AI_TUTOR_EFFORT=low RESEND_API_KEY=… EMAIL_FROM=… ALLOWED_ORIGIN=https://<owner>.github.io`.
   Until then the tutor shows "not enabled" and emails are skipped; in-app notifications still work.

## What is weaker than the server version
- **No HTTP security headers.** Pages cannot send headers. A `<meta>` Content-Security-Policy is
  used (needs `'unsafe-inline'` for Next's bootstrap scripts, cannot set `frame-ancestors`);
  `X-Frame-Options`, a nonce CSP and custom HSTS are not possible. HTTPS is enforced by GitHub.
- **Validation and rate limiting are not server-side any more.** The browser talks to Supabase
  directly; everything that matters must hold in RLS, constraints and RPCs (it was designed so).
- **SEO:** fixed pages are pre-rendered; content from the database (programs, courses, articles)
  is loaded after the page opens, and its URLs are `?slug=` links.
- **No proxy / session refresh on the server;** the Supabase client refreshes tokens in the browser.
- Old `/ar/programs/<slug>` style links no longer exist.

## Testing
`pnpm e2e` serves `out/` with `scripts/static/serve.mjs` and answers Supabase from a mock
(`tests/e2e/fixtures.ts`), so live-data flows (login, enrolment, exams) must be checked by hand
on the deployed site after step 2.
