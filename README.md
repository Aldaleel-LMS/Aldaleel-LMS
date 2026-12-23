# Aldaleel LMS

Bilingual (Arabic/English) website for PMI exam-prep training, for
**شركة الدليل الرقمي لتقنية المعلومات والنظم الجغرافية – Aldaleel Raqamee**.

Stack: Next.js 16 (App Router) · TypeScript · Tailwind CSS 4 · next-intl ·
Supabase (Postgres, Auth, RLS).

**Current state:** the public site, sign-in, the account page and an empty admin
dashboard. The management and trainee screens are being rebuilt.

## Getting started

```bash
pnpm install
cp .env.example .env.local   # fill in the Supabase URL and publishable key
pnpm dev                      # http://localhost:3000 → /ar
```

## Scripts

| Command | What it does |
| --- | --- |
| `pnpm typecheck` | Generate route types and run `tsc` |
| `pnpm lint` | ESLint |
| `pnpm test` | Unit tests (vitest) |
| `pnpm test:db` | Migrations + pgTAP RLS tests on a throwaway local Postgres (no Docker) |
| `pnpm test:db:supabase` | Same tests through `supabase test db` (needs the local Supabase stack) |
| `pnpm e2e` | Playwright tests against a production build (`pnpm build` first). Set `E2E_LIVE_DATA=1` to also run tests that read seeded data from Supabase |
| `pnpm check` | Type check, lint, unit tests and build |

## Database

Schema changes go only through numbered migrations in `supabase/migrations/`,
each with permission tests in `supabase/tests/database/`. Every table has RLS.

- First administrator: [docs/FIRST_ADMIN.md](docs/FIRST_ADMIN.md)
- Auth dashboard settings: [docs/SUPABASE_AUTH_SETUP.md](docs/SUPABASE_AUTH_SETUP.md)
- Regenerate `src/lib/supabase/database.types.ts`: `python3 scripts/db/gen-types.py` (or the Supabase CLI)

## Rules this codebase follows

- No invented content: prices, dates, trainers, testimonials or accreditations
  appear only once entered by the company. Empty states otherwise.
- Certificates are issued by Aldaleel, not PMI.
- Secrets live in environment variables, never with a `NEXT_PUBLIC_` prefix.
