# Execution log

## Phase 1 · Foundation (2026-12-04)

### What was done
- Next.js 16.5 App Router app with TypeScript, Tailwind 4 and next-intl:
  Arabic at `/ar` (default, RTL) and English at `/en` (LTR). The language
  switcher keeps the current page.
- Brand tokens from the logo indigo palette, IBM Plex Sans Arabic and Inter fonts.
- Public shell: header, footer with the PMI trademark disclaimer, a home page and
  a programs page that show empty states instead of invented courses.
- Supabase Auth: sign in, sign up, forgot and reset password, email confirmation
  route, sign out. All input validated on the server with zod; auth errors do not
  reveal whether an account exists.
- Protected portals (`/learn`, `/trainer`, `/org`, `/admin`, `/account`): the
  proxy redirects signed-out visitors, every page re-checks the user and role on
  the server, and RLS enforces it again in the database.
- Account page where users edit their own name, phone and language.
- Admin page with real counts and the latest audit entries.
- Security headers (HSTS, frame denial, nosniff, referrer and permissions policy),
  `robots.txt` that excludes portals, and a sitemap of public pages.

### Files changed
- App: `src/app/[locale]/**`, `src/app/auth/confirm/route.ts`, `src/app/robots.ts`,
  `src/app/sitemap.ts`, `src/app/icon.png`, `src/app/globals.css`
- Libraries: `src/lib/{auth,account,supabase,validation}/**`, `src/lib/env.ts`,
  `src/i18n/**`, `src/proxy.ts`, `src/messages/{ar,en}.json`
- Components: `src/components/{ui,layout,auth,portal}/**`
- Database: `supabase/migrations/*`, `supabase/tests/database/*`, `supabase/config.toml`
- Tooling: `package.json`, `vitest.config.mts`, `playwright.config.ts`,
  `.github/workflows/ci.yml`, `scripts/db/*`, `.env.example`

### Database changes
| Migration | Content | Remote |
| --- | --- | --- |
| `20261204003554_identity_and_access` | `private` schema and helpers; `roles`, `permissions`, `role_permissions`, `profiles`, `user_roles`, `site_settings`, `audit_logs`; RLS on every table; signup trigger (profile + student role); last-admin protection; audit triggers; column-level grants | Applied |
| `20261204003607_reference_roles_permissions` | 4 roles, 17 permissions, default role matrix | Applied |
| `20261204044653_advisor_fixes` | Indexes on two foreign keys; revoke API execute on Supabase's `rls_auto_enable()` event-trigger function | Applied; security advisor now reports no issues |

### Tests and results
- TypeScript (`pnpm typecheck`): pass
- ESLint (`pnpm lint`): pass, no warnings
- Build (`pnpm build`): pass
- Unit tests (`pnpm test`, vitest): 32 passed
- Database RLS tests (`pnpm test:db`, pgTAP on local Postgres 16): 5 files, 46 passed.
  These cover signup defaults, cross-user isolation, anonymous denial, admin-only
  role grants with audit actor, the last-admin rules, audit log write denial,
  settings visibility and column-level profile protection.
- End-to-end (`pnpm e2e`, Playwright, desktop and mobile): 30 passed. These cover
  Arabic default and RTL, English LTR, language switch keeps the page, all five portals redirect
  signed-out visitors, server-side form validation, off-site `next` rejection,
  confirm-link failure, localized 404, robots exclusions and no horizontal scroll.

### Remaining issues
- The "multiple permissive policies" performance advisor warning is deferred
  (needs DROP POLICY; harmless at current scale).
- Supabase Auth URL configuration and email templates must be set in the
  dashboard (see `docs/SUPABASE_AUTH_SETUP.md`).
- Signed-in flows (login, portal role checks with real accounts) are covered by
  pgTAP at the database level but not yet end-to-end; that needs a test project
  or local Supabase stack in CI.
- Admins cannot yet deactivate users or grant roles from the UI (phase 3).

### Next step
Phase 2: catalog (programs, courses, units, lessons) with public pages and admin management.

## Phase 2 · Catalog and public site (2026-12-04)

### What was done
- Catalog data model: categories, the four PMI exam tracks (official names only,
  descriptions left to the company), programs, courses, delivery modes, prices,
  modules, lessons, lesson resources and articles (knowledge centre and news).
- Inbound requests: contact messages, course interest registrations and corporate
  quotation requests. Visitors can only submit; staff with the new `leads.manage`
  permission read and handle them. Each form has a honeypot field, server-side
  validation and a database rate limit (3 per email per table per 10 minutes).
- Public pages in Arabic and English: programs (search and track/category filters),
  program, course (fees only when a published, currently valid price exists,
  otherwise "announced once approved"; outline titles only), certification tracks
  and track pages, knowledge centre, news, about, consulting, corporate training
  (quotation form), contact, FAQ, privacy and terms. Every page shows an honest
  empty state until the company adds content. Dynamic sitemap.
- Admin screens: overview with catalog counts and new requests, programs, courses
  (details, delivery modes, prices with publish/unpublish, modules and lessons),
  categories, certification tracks, articles, requests (by type, with status and
  internal note; quoted amount for quotations) and site content (page texts and
  contact details).
- Header redesigned to fit every width: two rows (logo and actions, then a
  scrollable menu) below 1280 px, one row above. English menu labels shortened.
- Fixed a validation bug found by the new unit tests: an unchecked checkbox
  (absent from form data) failed validation instead of reading as false.

### Database changes
| Migration | Content | Remote |
| --- | --- | --- |
| `20261204053626_catalog_and_content` | 13 tables listed above with RLS and column grants; `leads.manage` permission; price approval stamp; `published_at` stamp; request rate limit and handled-by stamp; audit triggers on prices, status changes and quotations; `private.is_course_public` / `is_module_public`; `public.course_outline()` RPC; 4 exam tracks seeded | Applied |

Security advisor after apply: one intentional finding. `public.course_outline()`
is a SECURITY DEFINER function callable by visitors; it returns only module and
lesson titles of published courses, never lesson bodies or resources.
Performance advisor: only "unused index" notices (the tables are empty) and the
phase 1 "multiple permissive policies" note.

### Tests and results
- TypeScript, ESLint, build: pass
- Unit tests: 43 passed (new: bilingual field fallback, catalog and request schemas)
- Database RLS tests: 6 files, 78 passed (new file `050_catalog.test.sql`, 32 tests:
  visitors see only published programs/courses and valid published prices, never
  drafts, lesson bodies or resources; anyone can submit requests but cannot set
  status or read them; staff permissions; rate limit; audit of price changes).
- End-to-end: 52 passed, 4 skipped (desktop and mobile). New: empty states on public
  pages, PMI disclaimer, 404 for unknown slugs, contact form server validation,
  honeypot, quotation form in Arabic. The skipped tests read the seeded exam
  tracks and run only with `E2E_LIVE_DATA=1` against a reachable Supabase project.
- Manual screenshots in Arabic and English at 360, 412, 768, 1024 and 1280 px:
  no horizontal scroll.

### Remaining issues
- Admin screens are not yet covered end-to-end (needs a signed-in test account
  against a test project).
- Lesson editing is add/delete only; editing a lesson in place, file uploads for
  lesson resources and article cover images come with storage in a later phase.
- The forms have a honeypot and rate limit but no CAPTCHA; add one before launch
  if spam appears.
- No email notification to staff when a request arrives yet.

### Next step
Phase 3: user and role management in the admin, organizations and groups.
