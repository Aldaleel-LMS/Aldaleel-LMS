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
| `20261204010000_advisor_fixes` | Indexes on two foreign keys; revoke API execute on Supabase's `rls_auto_enable()` event-trigger function | **Pending**: Supabase asked for confirmation and it timed out |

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
- Apply migration `20261204010000_advisor_fixes` to the remote project.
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
