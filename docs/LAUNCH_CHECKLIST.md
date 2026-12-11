# Pre-launch checklist

Status key: ✅ done and tested in the repository · 🟡 needs an action from the owner · ⏳ measure on the live preview.

## A. The 24 acceptance criteria
| # | Criterion | Status | Where |
|---|---|---|---|
| 1 | Arabic and English | ✅ | `src/messages/{ar,en}.json`, routes `/ar`, `/en` |
| 2 | RTL and LTR correct | ✅ | `dir` set per locale, checked per phase |
| 3 | Phone and desktop | ✅ | e2e runs a desktop and a mobile project |
| 4 | Registration and authentication | ✅ | `/auth/*`, proxy guards portals |
| 5 | Student portal | ✅ | `/learn` |
| 6 | Trainer portal (now the training sections of the admin dashboard) | ✅ | `/admin/sessions` (old `/trainer` links redirect) |
| 7 | Organization portal | ✅ | `/org` |
| 8 | Admin | ✅ | `/admin` |
| 9 | Exams with server-side grading | ✅ | `submit_exam_attempt`, pg_cron auto-submit |
| 10 | Registration and payment under permission controls | ✅ | RLS plus `enroll_in_group` |
| 11 | Certificates and verification | ✅ | `/verify`, issued by Aldaleel |
| 12 | User data protection | ✅ | RLS, column grants, no chat storage, audit log |
| 13 | RLS tests for every role | ✅ | 288 pgTAP assertions (`pnpm test:db`) |
| 14 | TypeScript check | ✅ | `pnpm typecheck` |
| 15 | ESLint | ✅ | `pnpm lint` |
| 16 | Production build | ✅ | `pnpm build` |
| 17 | Functional and integration tests | ✅ | vitest unit tests, Playwright e2e, pgTAP |
| 18 | No critical console errors | ✅ | hardening spec fails on any console error (public pages) |
| 19 | Database and migrations documentation | ✅ | `docs/DATABASE.md` |
| 20 | Operations runbook | ✅ | `docs/RUNBOOK.md` |
| 21 | First-admin guide | ✅ | `docs/FIRST_ADMIN.md` |
| 22 | User guides | ✅ | `docs/USER_GUIDES.md` |
| 23 | Pre-launch checklist | ✅ | this file |
| 24 | Backup and restore plan | 🟡 | written in the runbook; the first restore drill must be done by the owner |

## B. Security and quality gates (automated in CI)
- ✅ Security headers: CSP, HSTS, X-Frame-Options, Referrer-Policy, nosniff, Permissions-Policy, COOP.
- ✅ Session cookies are Secure (production) and SameSite=Lax. They are not HttpOnly because the Supabase browser client must read them; the CSP is the protection against script access.
- ✅ axe-core, WCAG 2.2 AA, no violations on 10 public pages in desktop and mobile.
- ✅ Secret scan of tracked files and the public bundle; `NEXT_PUBLIC_` names checked.
- ✅ `pnpm audit --audit-level=critical` and Dependabot.
- ✅ Lighthouse (phone profile, local build): accessibility 100, best practices 100 on three pages.
- ⏳ Performance: Lighthouse on the sandbox build reports LCP of 3.0 to 3.9 s with performance scores of 78 to 87, but the first byte took several seconds because the sandbox cannot reach Supabase. Re-run against the GitHub Pages site (`npx lighthouse https://<preview>/ar --preset=perf --form-factor=mobile`) and check LCP under 2.5 s. The Arabic font loads four weights; if LCP is still above target, reduce them.

## C. Actions only the owner can do
1. 🟡 Buy the domain and add it in Settings → Pages and set the `NEXT_PUBLIC_SITE_URL` variable (empty `NEXT_PUBLIC_BASE_PATH`); set `NEXT_PUBLIC_SITE_URL` to it **before** issuing any certificate (the QR uses it).
2. 🟡 Switch the GitHub default branch to `main` after merging the pull request.
3. 🟡 Supabase Auth settings from `docs/SUPABASE_AUTH_SETUP.md`: site URL, redirect URLs, email confirmation, leaked-password protection, SMTP.
4. 🟡 Resend: `RESEND_API_KEY` and `EMAIL_FROM` as Supabase secrets for the `send-email` function (verify the sending domain).
5. 🟡 AI tutor: `AI_PROVIDER_API_KEY` as a Supabase secret, deploy the `tutor` function, set `NEXT_PUBLIC_TUTOR_ENABLED=true`, and a spending limit in the Anthropic console.
6. 🟡 Promote the first administrator (`docs/FIRST_ADMIN.md`).
7. 🟡 Enter real content: bank details (`payment.bank_details`), about and contact pages, categories, certifications, programs, courses, trainers, prices and dates. Nothing is invented by the system; empty states show until you publish.
8. 🟡 Decide pass thresholds for certificates (plan decision 7).
9. 🟡 Confirm the backup level (daily only, or PITR), set up the weekly export, and run the restore drill once.
10. 🟡 Have two real accounts per role try the main paths on the live preview (register, pay, approve, learn, exam, certificate, verify) in Arabic and English, on a phone.
11. 🟡 Privacy policy and terms text reviewed by the company before launch.

## D. Launch day
- [ ] CI green on `main`; latest migration applied.
- [ ] Environment variables present in Production (section C).
- [ ] Smoke test: `/ar`, `/en`, register, sign in, verify page, one admin action.
- [ ] Backup taken immediately before launch and its location written down.
- [ ] Supabase Control Center live: migration applied, `supabase-usage` deployed, `SUPABASE_MANAGEMENT_TOKEN` set (`docs/SUPABASE_CONTROL_CENTER.md`).
- [ ] Someone watches Supabase logs and the Pages workflow for the first day.
