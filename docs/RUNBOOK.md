# Operations runbook

## Environment variables
Hosting is GitHub Pages (see `docs/GITHUB_PAGES.md`); public values are repository variables, server secrets are Supabase Edge Function secrets. Anything prefixed `NEXT_PUBLIC_` is visible to every visitor, so it must never hold a secret. CI runs `scripts/security/scan-secrets.sh` to enforce this.

| Variable | Public | Purpose |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | yes | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | yes | publishable (anon) key |
| `NEXT_PUBLIC_SITE_URL` | yes | the real site origin. Certificate QR codes use it, so set the real domain before issuing any certificate |
| `RESEND_API_KEY`, `EMAIL_FROM` | no | email. Without them only in-app notifications are sent |
| `AI_PROVIDER_API_KEY` | no | Claude API key for the tutor. Unset means the tutor shows "not enabled yet" |
| `AI_TUTOR_MODEL`, `AI_TUTOR_EFFORT` | no | optional, default `claude-opus-5-5` and `low` |

## Deploy
1. Merge to `main`. CI must be green (type check, lint, unit, build, secret scan, e2e, dependency audit, pgTAP).
2. The `Deploy to GitHub Pages` workflow builds and publishes `main` automatically.
3. Apply any new migration to Supabase before or together with the deploy (migrations are additive, so the old app keeps working).
4. Smoke test: `/ar`, `/en`, sign in, `/ar/verify`.

Rollback: re-run the workflow on the previous good commit (Actions → Deploy to GitHub Pages → Run workflow). Migrations are not rolled back; write a new corrective migration.

## Database
See `docs/DATABASE.md`. `pg_cron` job `close-expired-exam-attempts` submits expired exam attempts every minute. Check it: `select * from cron.job_run_details order by start_time desc limit 5;`

## Auth and email
Dashboard settings are in `docs/SUPABASE_AUTH_SETUP.md`. The first administrator is promoted by hand: `docs/FIRST_ADMIN.md`.

## Security checks
- Headers (CSP, HSTS, frame, referrer, permissions) are set in `next.config.ts` and tested in `tests/e2e/hardening.spec.ts`.
- The CSP is built per request in `src/proxy.ts` (`src/lib/security/csp.ts`) with a fresh nonce and `'strict-dynamic'`; scripts have no `'unsafe-inline'`. Styles keep `'unsafe-inline'`. API routes and `/auth/confirm` get a deny-all CSP from `next.config.ts`. Pages must stay dynamically rendered: a statically prerendered page cannot carry a per-request nonce.
- Dependabot opens weekly update pull requests. `pnpm audit --audit-level=critical` fails CI on a critical vulnerability.
- Rotate a leaked key at once: Supabase (Settings, API Keys) or Resend or Anthropic console, then update the Supabase secret or repository variable and redeploy.

## Incidents
| Symptom | Check |
|---|---|
| Nobody can sign in | Supabase status, auth settings (site URL and redirect URLs), `NEXT_PUBLIC_*` values |
| Exams do not auto-submit | pg_cron job history (above) |
| Emails missing | `RESEND_API_KEY`, `EMAIL_FROM`, Resend dashboard; in-app notifications still work |
| Tutor says not enabled | `AI_PROVIDER_API_KEY` missing in Supabase secrets or `NEXT_PUBLIC_TUTOR_ENABLED` not `true` |
| Tutor limit reached | by design: 30 messages per user per Tripoli day |
| Certificate QR points to the wrong host | `NEXT_PUBLIC_SITE_URL`; already issued certificates keep their stored verification code, only the QR host changes after reissue |
| Wrongly issued certificate | Admin, Certificates, revoke. Verification then shows it as revoked |

## Backup and restore plan
**What is backed up**
1. Daily Supabase backups (included in the plan).
2. Point-in-time recovery if the project is on a plan that includes it. Decide this before launch (see the launch checklist).
3. Weekly independent export, kept outside Supabase:
   `pg_dump "$SUPABASE_DB_URL" --no-owner --format=custom -f aldaleel-$(date +%F).dump`
   Store it encrypted in a second location. The connection string is a secret; never commit it.
4. Uploaded files (if storage buckets are added) are exported with the same schedule.
5. The code is in GitHub.

**Restore drill (do it once before launch, then every quarter)**
1. Create a scratch Supabase project or a local Postgres 17. Never restore over production for a drill.
2. `pg_restore --no-owner --clean --if-exists -d "$SCRATCH_DB_URL" aldaleel-<date>.dump`
3. Run `pnpm test:db` equivalents against it or check row counts: `select count(*) from public.profiles, public.enrollments;`
4. Point a preview deployment at the scratch project and sign in.
5. Record date, duration and result in `docs/EXECUTION_LOG.md`.

**Real restore**: pause writes (maintenance notice), restore from the latest good backup or PITR timestamp in the Supabase dashboard, re-run the smoke test, tell users what data window was lost.

Targets to confirm with the business: recovery point (24 hours with daily backups, minutes with PITR) and recovery time (a few hours).
