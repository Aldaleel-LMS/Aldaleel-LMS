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
- Admins cannot yet deactivate users or grant roles from the UI (done in phase 3).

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
Phase 3: registration and payment (groups, sessions, enrollments, payments, notifications, user management).

## Phase 3 · Registration and payment (2026-12-04)

### What was done
- **Groups.** A group is one scheduled run of a course, with a code, dates, seats, delivery mode,
  location, sessions (with an online link shown only to confirmed trainees and the group's
  trainers) and assigned trainers.
- **Enrollment.** Signed-in trainees register from the course page through `enroll_in_group()`.
  The database copies the published, currently valid price (the group's mode first, then an
  all-modes price) and enforces seats under a row lock on the group, so two people can't take
  the last seat. If no price is published, the amount stays empty and staff set it.
- **Payment.** Trainees report a bank transfer (amount, reference, date) for their own pending
  enrollment. Staff confirm or reject it, and a rejection needs a reason. Staff record cash
  payments as already confirmed. Once confirmed payments cover the amount due, the enrollment is
  confirmed automatically. A trainee can never change a payment's or an enrollment's status.
- **PaymentProvider layer** (`src/lib/payments/provider.ts`) with the manual provider; an online
  gateway can be added later without touching the data model.
- **Notifications.** In-app notifications are written by database triggers (enrollment received,
  confirmed, cancelled; payment confirmed or rejected) and listed on the learner dashboard. Email
  goes through Resend when `RESEND_API_KEY` and `EMAIL_FROM` are set; otherwise it is skipped
  and never blocks the action.
- **Admin screens.**
  - Groups: list, new, edit with sessions, trainers and enrollments, plus a status, amount due
    and note for each enrollment, cash/transfer recording and enrolling someone by email.
  - Payments: a review queue with confirm or reject, and recent decisions.
  - Users: search by name, email or phone; grant or remove roles; activate or deactivate. The
    last admin stays protected and you can't change your own admin role or status.
  - The overview shows open groups, pending payments and pending enrollments.
  - Site content now has a "Bank details for transfers" field.
- **Learner portal.** Real counts, my registrations, notifications, and a registration page
  with status, amount due, bank details, the transfer form, sessions with join links once
  confirmed, and payment history.

### Database changes
| Migration | Content | Remote |
| --- | --- | --- |
| `20261204100911_enrollment_and_payments` | `course_groups`, `group_trainers`, `group_sessions`, `enrollments`, `payments`, `notifications` with RLS and column grants; capacity trigger under row lock; status, review and payment-application triggers; audit triggers; RPCs `enroll_in_group`, `group_seats_left`, `group_session_links`, `admin_list_users`, `admin_user_email` | Applied |

Security advisor: the new RPCs are reported as SECURITY DEFINER functions callable through the
API. This is intentional. Each one checks the caller inside: an enrolled, trainer or staff check,
a staff permission check, or public seat counts only. The two admin functions raise "not allowed"
for anyone without a staff permission.

### Tests and results
- TypeScript, ESLint, build: pass
- Unit tests: 47 passed (new: group, session, transfer schemas; Libya-time conversion)
- Database tests: 7 files, 112 passed. The new file `060_enrollment.test.sql` has 34 tests:
  - visitors see open groups and session dates but never meeting links or enrollments;
  - enrolling in a draft group, twice, or directly by insert is refused;
  - price copy, and a full group refusing another enrollment;
  - a trainee can't confirm their own enrollment or payment, or record cash or approved payments;
  - other trainees see nothing of yours, and trainers see their group's enrollments but not payments;
  - approval records the reviewer and confirms the enrollment, and a cancelled seat can be taken again;
  - meeting links go only to confirmed trainees, and only staff can list users.
- **Last-seat race test** (`scripts/db/race-test.sh`): two real connections enroll in a one-seat
  group at the same moment. Exactly one gets the seat and the other is refused as full. It runs in
  `pnpm test:db` and in CI after `supabase test db`.
- End-to-end: 52 passed, 4 skipped (unchanged; new screens need a signed-in account and data).

### Remaining issues
- The new admin and learner screens were not checked in a browser here, because this sandbox
  can't reach Supabase and the screens need a signed-in account with data. They are covered by
  type checks and the database tests. They need a manual pass on the deployed preview.
- Email needs a Resend account and a sender on the company's domain (decision 10).
- Bank details must be entered under Admin → Site content before trainees can pay by transfer.
- A pending enrollment holds its seat until staff cancel it; there is no automatic expiry yet.
- Uploading a transfer receipt image is not supported yet; trainees give a reference number.

### Next step
Phase 4: learner portal and learning (modules and lessons for enrolled trainees, video player,
progress, free preview).

## Phase 4 · Learner portal and learning (2026-12-04)

### What was built
- **Course player** (`/learn/courses/[slug]`): progress bar, "start" or "continue where you left
  off" (the first lesson not yet completed), and the module and lesson list with ticks. Lessons the
  reader can't open are shown locked.
- **Lesson page** (`/learn/courses/[slug]/lessons/[lessonId]`): video, text, resources, "mark as
  complete" (and undo), previous and next lesson, and the course contents beside it.
- **Video embeds**: only YouTube (privacy-enhanced `youtube-nocookie.com`), Vimeo (keeps the
  unlisted hash) and Bunny Stream (`iframe.mediadelivery.net`) play inside the page. Any other
  https link is shown as a "watch the video" link, so staff can't place arbitrary pages in an iframe.
  The admin lesson page warns when a video link will show as a link.
- **Free preview**: lessons marked free preview are linked from the public course page and open
  at `/courses/[slug]/preview/[lessonId]` for any visitor, with a call to register.
- **Learner dashboard**: "My courses" with the percentage and lessons completed per course, and
  the next five sessions. The registration page and the public course page show "Go to the course"
  once a registration is confirmed.
- **Admin**: each lesson has an edit page (all fields, including free preview) with its link
  resources (add and delete). File resources wait for storage in a later phase; existing file rows
  show as "ask your trainer for this file".

### Database changes
| Migration | Content | Remote |
| --- | --- | --- |
| `20261204102012_learning` | `private.has_course_access` (confirmed or completed registration in any group of the course, trainer of one of its groups, or catalog manager); extra read policies on `course_modules`, `lessons`, `lesson_resources` (existing manager and free-preview policies untouched); `lesson_progress` table with own-row RLS and column grants; RPC `my_course_progress` | Applied |

Security advisor: one new expected entry, `my_course_progress`, which only counts the caller's own
progress on courses they can open. No other findings changed.

### Tests and results
- TypeScript, ESLint, build: pass
- Unit tests: 55 passed (new: video embed parser incl. look-alike hosts, http and `javascript:`
  links; outline grouping, previous/next across modules; progress rounding; resource links)
- Database tests: 8 files, 130 passed. New `070_learning.test.sql` (18 tests):
  - **a visitor, a signed-in stranger and a trainee whose payment is pending can't read a paid
    lesson** or its resources; they see free previews only;
  - a confirmed trainee reads their course's lessons and resources, but not another course's;
  - progress is recorded and counted, and refused on another course's lesson or for another user;
  - a group's trainer reads the course content.
- End-to-end: 56 passed, 4 skipped (new: course player sends a signed-out visitor to sign in;
  malformed or unknown preview links are 404).
- "Progress survives a reload": progress is stored in `lesson_progress`, never in the browser,
  so it is the same after a reload or on another device (covered by the database tests).

### Remaining issues
- As in phase 3, signed-in screens weren't clicked through in a browser here (no Supabase access
  from this sandbox). They need a manual pass on the deployed preview with a confirmed trainee.
- The video position isn't saved (`last_position_sec` exists for later); cross-site players don't
  report it without each provider's player script.
- No file uploads for lesson resources yet.

### Next step
Phase 5: exams (question bank entered by staff, practice and final exams, attempts and results).

## Phase 5 · Exams (2026-12-04)

### What was built
- **Question bank** (Admin → Questions): questions in Arabic and/or English with track, domain,
  topic, difficulty, explanation, source and an internal note; 2 to 6 answers with one or more
  correct. Statuses draft → review → approved → archived. Approval checks the answers and records
  who approved. An approved question is locked (text and answer key); to change it, archive it and
  write a new one, so past attempts keep their meaning. Trainers can propose questions as drafts in
  the database already (decision 6); their screen comes with the trainer portal in phase 6.
  Nothing is seeded: the bank is empty until your team writes questions.
- **Exams** (Admin → Exams): course (and optionally one group), type (practice, quiz, final, mock),
  questions per attempt (drawn from the exam's pool), time limit, pass mark, attempts allowed,
  open and close times (Libya time), shuffling of questions and answers, and whether answers and
  explanations are shown after submitting. Only approved questions can be added. The exam page
  lists every attempt with score and result.
- **Trainee**: "My exams" lists the published exams of their confirmed courses with attempts used,
  best score and start, resume or last-result buttons.
- **Exam player**: one question per screen, a countdown based on the server's deadline (corrected
  for a wrong device clock), each answer saved as soon as it changes (with a retry every 5 seconds
  on a bad connection and a warning before leaving with unsaved answers), "mark for review", a
  question map whose states use symbols as well as colour (● answered, ○ not answered, ⚑ marked),
  "choose N" on questions with several correct answers, and a confirmation step before submitting.
  At zero it submits by itself.
- **Result page**: score, pass or not, pass mark, and (when the exam allows review) each question
  with the trainee's answer, the correct answer and the explanation.

### How the rules are enforced
- Answer keys live in `question_answers.is_correct`, readable by exam managers only. Trainees get
  questions through `attempt_items()`, which returns labels and how many to choose, never which are
  correct.
- Trainees have no insert or update rights on attempts or responses. Starting, saving and
  submitting go through database functions that check the caller, the registration, the exam
  window and the attempt limit.
- The deadline is set by the database when the attempt starts. Saves are refused after it (with
  15 seconds' grace for the network). An attempt past its deadline is graded on the next call that
  touches it, so a trainee who closes the tab still gets their saved answers marked.
- A question counts as right only when the chosen answers are exactly the correct ones. The score
  is the weighted share of right questions; pass is score ≥ pass mark.

### Database changes
| Migration | Content | Remote |
| --- | --- | --- |
| `20261204104033_exams` | `question_bank`, `question_answers`, `exams`, `exam_questions`, `exam_attempts`, `exam_attempt_questions`, `exam_responses` with RLS; approval, lock and validation triggers; audit triggers on questions, answers and exams; `questions.propose` permission for trainers; functions `start_exam_attempt`, `attempt_questions`, `save_exam_response`, `submit_exam_attempt`, `attempt_review`, `my_exams` | Applied |
| `20261204120039_exam_attempt_items` | `attempt_items()`: the same as `attempt_questions()` plus how many answers to choose. Added as a new function so nothing is dropped. | Applied (the first version dropped a function and needed a confirmation; this one drops nothing) |

### Tests and results
- TypeScript, ESLint, build: pass
- Unit tests: 63 passed (new: timer and clock format, exam window, question/answer/exam schemas,
  Libya-time round trip)
- Database tests: 9 files, 168 passed. New `080_exams.test.sql` (38 tests), including:
  - visitors can't touch answer keys or exams; trainees can't read the bank or the keys;
  - the questions sent to a trainee carry no answer key;
  - incomplete questions can't be approved, approved keys can't change, drafts can't go in exams;
  - a trainer proposes but can't approve, and sees only their own proposals;
  - a stranger or a trainee with a pending payment can't start; draft exams can't be started;
  - a trainee can't write responses or change their score directly;
  - grading on the server (1 of 2 right = 50%, below a 70% pass mark);
  - **an attempt past its deadline is submitted automatically**; the attempt limit holds;
  - no review when the exam doesn't allow it; another user can't open an attempt.
- End-to-end: 60 passed, 4 skipped (new: exam pages send signed-out visitors to sign in).

### Remaining issues
- The exam player and admin screens weren't clicked through in a browser here (no Supabase access
  from this sandbox). They need a manual pass on the deployed preview: write two questions,
  approve them, build a short exam with a 2-minute limit, and take it as a confirmed trainee.
- The trainer view of results and question proposals comes in phase 6.
- Correction to phase 4: that phase ended with 55 unit tests, not 62 as first written.

### Next step
Phase 6: trainer portal (groups, trainees, attendance, materials, reports, exam results).

### Phase 5 follow-up · Auto-submit (2026-12-04)
Reported: the exam didn't submit itself when time ran out.
- `attempt_items` (migration `20261204120039`) is now applied, so the player loads.
- Player: when the clock reaches zero a "Time is up" screen covers the exam and the answers are
  submitted. If that request fails or doesn't move on within 8 seconds, the page loads the result
  directly. The server grades an expired attempt whenever it is read, so the result is the same.
  The clock is also re-checked the moment a background tab comes back to the front. Checked in a
  browser with a 4-second exam: the screen appeared at zero and the page moved to the result.
- Database: migration `20261204120412_exam_auto_close` adds `private.close_all_expired_attempts()`
  and a pg_cron job that runs it every minute. Attempts are then closed even when the trainee
  closed the tab or the phone went to sleep. 2 new pgTAP tests (170 in total). Applied after the
  person approved it; the job `close-expired-exam-attempts` is active.

## Phase 6 · Trainer portal (2026-12-04)

### Built
- **Database** (migration `20261204121429_trainer_portal`, applied):
  - `attendance`: one row per session and enrollment, status present / late / absent / excused,
    an optional note. The database stamps who recorded it and when. A trigger refuses trainees who
    aren't confirmed members of the session's group, and sessions more than 15 minutes in the
    future. Audit trigger.
  - `group_materials`: https links per group, with a "visible to trainees" switch. Audit trigger.
  - RLS: trainers read and write only for groups they are assigned to (`private.can_manage_group`);
    staff with `groups.manage` can do the same everywhere. Trainees read their own attendance and
    the visible materials of their groups. Only staff can delete attendance.
  - Read models: `trainer_groups()`, `trainer_group_roster(group)` (names, lesson progress,
    attendance counts, exam summary) and `trainer_group_exam_results(group)`. Each one checks the
    assignment and raises "not allowed" for any other group.
  - Trainers get no new rights on enrollments, attempts or grades.
- **Trainer portal** `/trainer`:
  - dashboard: active groups, active trainees, today's and upcoming sessions;
  - my groups, and a group page with trainees (progress, attendance, exams), sessions, exam
    results and materials;
  - sessions (today, coming up, earlier) and an attendance sheet with "mark the rest present";
  - materials across groups; reports per group (average progress, attendance rate, pass rate);
  - question proposals: trainers write drafts with answers and send them to review. Approval stays
    with the training team (the existing trigger enforces it).
- **Trainee side**: the course page now lists group materials and the trainee's attendance.
- Numbers show "—" when nothing is recorded; nothing is estimated or seeded.

### Tests and results
- TypeScript, ESLint, build: pass
- Unit tests: 73 passed (new: Tripoli calendar days, session split, attendance window, rates and
  group summary, attendance sheet parsing, material links)
- Database tests: 10 files, 200 passed. New `090_trainer.test.sql` (30 tests), including:
  - a trainer sees only their assigned group; the roster and results of another group are refused;
  - attendance for another group, a pending enrollment or a future session is refused;
  - the recorder is stamped by the database; trainers can correct but not delete;
  - a trainer can't change an enrollment status or write exam attempts;
  - trainees read their own attendance and visible materials, and can't record attendance.
- End-to-end: 76 passed, 4 skipped (new: every trainer page sends signed-out visitors to sign in).
- Browser check at phone width (390px), Arabic and English: the attendance sheet, session list,
  figures and material form render without horizontal scroll, and "mark the rest present" fills
  only empty rows. Rendered with sample props on a temporary page that was then deleted.
- Supabase advisors: only the expected notices (SECURITY DEFINER RPCs callable by signed-in users,
  unused indexes on empty tables).

### Remaining issues
- Signed-in trainer pages weren't clicked through against live data here (no Supabase access from
  this sandbox). Manual pass on the preview: assign a trainer to a group with a confirmed trainee
  and a session, take attendance, add a material, and check the trainee's course page.
- Materials are links only; file uploads need a storage bucket (later phase if wanted).

### Next step
Phase 7: certificates and verification.

## Phase 7 · Certificates and verification (2026-12-04)

### Built
- **Database** (migration `20261204123951_certificates`, applied):
  - `issued_certificates`: type (completion / attendance), a random 16-character verification
    code (80 bits, no 0/O/1/I), the holder's name and the course title and hours copied at issue
    time, issued by / at, revoked by / at and reason. One valid certificate of each type per
    registration. Audit trigger.
  - Nobody writes the table directly. `issue_certificate()` and `revoke_certificate()` check
    `certificates.manage`. Issuing needs a confirmed or completed registration and a name; staff
    can type the printed name when the profile has none. The holder is notified. Revoking needs a
    reason.
  - `verify_certificate(code)` is public. It returns only the name, course, type, issue date and
    revoked date, and ignores case, spaces and dashes in the code.
  - RLS: holders read their own certificates; staff read all; trainers and others read none.
- **Admin** `/admin/certificates`: issued list with search by name or code; per group, each
  trainee's attendance rate, lesson progress and final exam result next to an issue form (plan
  decision 7: issued by hand, no automatic thresholds because no pass rates are approved yet);
  certificate page with print and revoke.
- **Trainee** `/learn/certificates`: list and the certificate itself, with "Print or save as PDF".
  The dashboard's certificate count is now real.
- **Public** `/verify` and `/verify/[code]` (opened by the QR code): valid, revoked with its date,
  or not found. Results are marked noindex. Linked from the footer and listed in the sitemap.
- **Certificate sheet**: bilingual A4 landscape, Arabic and English on the same page, QR code
  (`qrcode` 1.5.4, rendered as SVG on the server) and the code printed under it, an
  "authorized signature" line without any invented name, and the statement that it is issued by
  Aldaleel and is not a PMI certification. A revoked certificate shows a "revoked" watermark.

### Tests and results
- TypeScript, ESLint, build: pass
- Unit tests: 80 passed (new: code normalising, shape and formatting, verification link,
  issue and revoke schemas)
- Database tests: 11 files, 226 passed. New `100_certificates.test.sql` (26 tests), including:
  direct writes refused even for admins; the name, title and hours are copied; one valid
  certificate per type; pending registrations and missing names refused; trainers and trainees
  can't issue; a trainee reads only their own and can't edit; visitors can't list but can verify
  by code; revoking needs a reason; **a revoked certificate shows as revoked with its date**.
- End-to-end: 86 passed, 4 skipped (new: the verification form in both languages, bad and good
  codes, noindex on results, sign-in on the portal pages).
- Print check: the sheet printed to PDF from Chrome is exactly one A4 landscape page, with the
  Arabic text shaped correctly. Checked on screen in Arabic (desktop) and English (390px phone)
  with no horizontal scroll, and with the revoked watermark. Rendered with sample data on a
  temporary page that was then deleted.
- Supabase advisors: only the expected notices (`verify_certificate` is public on purpose).

### Remaining issues
- No pass thresholds are approved yet (plan decision 7). Staff judge from the figures shown.
- The PDF is made by the browser's "Save as PDF". There is no server-side PDF file.
- Set `NEXT_PUBLIC_SITE_URL` to the real domain before issuing certificates. The QR code and the
  printed link use it.
- Signed-in pages weren't clicked through against live data here (no Supabase access from this
  sandbox). Manual pass on the preview: issue a certificate to a confirmed trainee, open it as the
  trainee, scan the QR code, revoke it and scan again.

### Next step
Phase 8: organizations portal.

## Phase 8 · Organizations portal (2026-12-04)

### What was built
- Migration `20261204130125_organizations.sql`: `organizations` and `organization_members`
  (employee list with name, email, employee number and a manager flag), and a new
  `enrollments.organization_id` for sponsored training.
  - Emails are trimmed and lower-cased. An employee row links to the account with the same
    **confirmed** email, now or when the person confirms later. A linked manager gets the
    `org_admin` role. A row can't be moved to another organization.
  - An enrollment can only name an organization the trainee works for (`not_org_member`).
  - RLS: managers read only their own organization and its employees, and only while the
    organization is active. Employees read only their own membership row. Only staff with
    `organizations.manage` can write. Audit triggers on both tables.
  - `my_organizations()` and `org_employee_progress(org)`: one row per employee and sponsored
    enrollment with lessons done, attendance counts, exams taken and passed, and certificates.
    No payment data and no exam answers. Managers can't read enrollments, payments or attempts
    directly.
- Admin: `/admin/organizations` (list and create), `/admin/organizations/[id]` (edit, employee
  list, add, edit, remove, manager flag, and CSV import by paste: name, email, optional number,
  up to 1,000 lines, known emails updated, bad lines reported by line number). On the group
  page, an enrollment can be marked as sponsored by one of the trainee's organizations.
- Organization portal: `/org` (seven indicators: employees, with an account, in training,
  courses completed, average progress, attendance rate, certificates), `/org/employees`
  (progress table, and a "not in training" tab with account status and a link to the quotation
  form), `/org/courses` (sponsored courses and groups), `/org/reports` (CSV download with a
  UTF-8 BOM for Excel; cells that look like formulas are defused). A switcher appears when a
  person manages several organizations.

### Tests and results
- TypeScript, ESLint, build: pass
- Unit tests: 91 passed (new: CSV parsing and limits, export quoting and formula guard,
  indicators, form validation)
- Database tests: 12 files, 254 passed. New `110_organizations.test.sql` (28 tests), including:
  email normalising and linking, unconfirmed accounts not linked, managers get the role, a
  manager sees only their organization, can't read another organization's progress, can't read
  enrollments, payments or attempts, can't add or promote employees; employees and visitors see
  nothing; an inactive organization loses access.
- End-to-end: 104 passed, 4 skipped (new: sign-in redirect on all organization and admin
  organization pages, the report download, the quotation anchor).
- Checked at 390px in Arabic and English with sample data on a temporary page (then deleted):
  no horizontal page scroll; wide tables scroll inside their frame.
- Supabase advisors: only the expected SECURITY DEFINER notices.

### Remaining issues
- Signed-in pages weren't clicked through against live data here. Manual pass on the preview:
  create an organization, import a list, sign up as a listed manager, check `/org`, sponsor an
  enrollment from the group page, download the CSV.
- Quotation requests from managers go through the public corporate form; they are not yet tied
  to the organization record.

### Next step
Phase 9: admin dashboard and AI tutor.

## Phase 9 · Admin dashboard and AI tutor (2026-12-04)

### What was built
- Migration `20261204145813_dashboard_ratings_tutor.sql`:
  - `course_ratings`: a trainee rates a course they are actively enrolled in or finished (1 to
    5 stars, optional comment). A trigger stamps the rater from the registration. Owners and
    staff read; ratings are not published on the site. Audited.
  - `ai_usage`: one row per person and Tripoli day with message and token counts only. There is
    no column for conversation text. `ai_claim_message()` takes one message atomically (the
    unique row serialises concurrent requests) and refuses the 31st (`ai_daily_limit`).
    Eligible: admins, trainers, and trainees with a confirmed or completed registration.
    Nobody can write or reset the counter directly.
  - `admin_dashboard(from, to, course)`: the overview figures, each a plain count or sum of
    real rows. `admin_ai_usage(days)`: daily totals without names or text.
- Admin:
  - `/admin`: date range and course filters; registrations, payments and revenue, exams,
    certificates, ratings, new requests, new accounts and tutor messages. Each figure links
    to its records.
  - `/admin/audit`: filter by dates, record type and action; who changed what, changed fields,
    and the full before/after snapshot.
  - `/admin/ratings`: average per course and every rating.
  - `/admin/ai-tutor`: whether the tutor is enabled, the model, and daily usage.
- AI tutor at `/learn/tutor` and `/trainer/tutor` (plan decision 5: Claude API, company
  account). `POST /api/tutor` checks the origin, the session and the input, claims the daily
  message in the database, then streams the answer from `claude-opus-5-5` (low effort,
  server-side refusal fallback on). The key is `AI_PROVIDER_API_KEY`, server-only. Without it
  the tutor shows "not enabled yet" and no message is counted. The conversation lives only in
  the browser tab; the server neither stores nor logs it. The system prompt keeps answers on
  project management, says Aldaleel is not PMI, and forbids guessing platform records.
- Trainees rate a course from its learning page.

### Tests and results
- TypeScript, ESLint, build: pass
- Unit tests: 103 passed (new: dashboard date range and figures, audit changed fields, tutor
  request validation and history trimming, prompt boundaries, rating form)
- Database tests: 13 files, 288 passed. New `120_dashboard_tutor.test.sql` (34 tests):
  visitors and pending trainees can't use the tutor; **messages 1 to 30 pass and the 31st is
  refused**; a refused message isn't counted; token counts are clamped; nobody writes or resets
  usage; usage has no content column; ratings need an active or finished registration and stay
  1 to 5; nobody rates someone else's registration; trainees can't read the dashboard; **every
  overview figure equals the matching row count**, and the course filter narrows them.
- End-to-end: 122 passed, 4 skipped (new: sign-in redirects on the new pages; the tutor
  endpoint refuses other sites, signed-out users and GET).
- Checked at 390px in Arabic and English with sample data on a temporary page (then deleted):
  no horizontal scroll.
- Supabase advisors: only the expected SECURITY DEFINER notices.

### Remaining issues
- The tutor is off until the company adds `AI_PROVIDER_API_KEY` (and optionally
  `AI_TUTOR_MODEL`, `AI_TUTOR_EFFORT`) to Vercel. A live answer wasn't tested here.
- In development, next-intl warns about setting keys containing "." (`Admin.settingKeys`).
  It's harmless in production; to tidy in phase 10.
- Signed-in pages weren't clicked through against live data here. Manual pass on the preview:
  open `/admin` with filters, open the audit log, rate a course as a trainee, and (once the key
  is set) ask the tutor a question.

### Next step
Phase 10: hardening and launch.

## Phase 10 · Hardening and launch (2026-12-04)

**Security**
- `next.config.ts`: Content-Security-Policy (self, Supabase origin, video embeds, `frame-ancestors 'none'`, `object-src 'none'`, no `unsafe-eval` in production), Cross-Origin-Opener-Policy, wider Permissions-Policy. Follow-up: the CSP is nonce-based (per request, `strict-dynamic`, no script `'unsafe-inline'`).
- Session cookies: Secure in production and SameSite=Lax (`src/lib/supabase/cookie-options.ts`). Not HttpOnly because the Supabase browser client reads them.
- CI: `pnpm audit --audit-level=critical` job, `scripts/security/scan-secrets.sh` (tracked files, `NEXT_PUBLIC_` names, `.next/static`), Dependabot for npm and GitHub Actions.

**Accessibility and performance**
- `tests/e2e/hardening.spec.ts`: header checks, plus axe (WCAG 2.2 AA) and console-error checks on 10 public pages, desktop and mobile.
- Fixes found by axe: language switcher accessible name now contains its visible text (tooltip instead of aria-label), muted text colour darkened to #5b6676 for 4.5:1, links inside running text are underlined.
- `Admin.settingKeys` message keys no longer contain dots (next-intl INVALID_KEY in dev).
- Lighthouse (phone profile, local production build): accessibility 100, best practices 100. LCP 3.0 to 3.9 s, but the sandbox cannot reach Supabase so first byte is slow; re-measure on the preview (listed in the launch checklist).

**Docs**: `docs/DATABASE.md`, `docs/RUNBOOK.md` (env, deploy, incidents, backup and restore plan), `docs/USER_GUIDES.md` (Arabic and English, four roles), `docs/LAUNCH_CHECKLIST.md` (24 criteria and owner actions).

**Checks**: typecheck, lint, 103 unit tests, build, 288 pgTAP plus the seat race test, 146 e2e passed (4 live-data skipped).

**Not done here (needs the owner)**: restore drill, preview LCP measurement, domain, Auth dashboard settings, Resend, AI key, real content.

### Phase 10 follow-up (2026-12-04)
- CSP is now nonce-based: built per request in `src/proxy.ts` (`src/lib/security/csp.ts`), `script-src 'self' 'nonce-…' 'strict-dynamic'`. API and `/auth/confirm` get `default-src 'none'`. New test checks a fresh nonce per response and that scripts carry it. Constraint: pages must remain dynamic (all are today).
- CI audit job no longer uses the pnpm cache (its post-step failed with nothing installed).
- Dependabot: major updates ignored (done by hand) and `supabase` ignored (pinned to the CI version); the first run could not update six packages.

### GitHub Pages static version (2026-12-04)
The owner hosts on GitHub, not Vercel, so the app is now a static export (`docs/GITHUB_PAGES.md`).
- Pages run in the browser through `src/lib/runtime/`; the Supabase client is browser-only; dynamic routes became `?id=`/`?slug=` pages.
- Removed: `src/proxy.ts`, nonce CSP, `/api/tutor`, `/auth/confirm` route, CSV export route. Added: meta CSP, `/auth/confirm/` client page, browser CSV export, Edge Functions `tutor` and `send-email` (written, **not deployed**).
- Workflow `.github/workflows/pages.yml`; `scripts/static/` (post-build index/404, static server for e2e).
- e2e now serves `out/` with Supabase mocked (`tests/e2e/fixtures.ts`): 134 passed (desktop + mobile). Header tests replaced by a meta-CSP test.
- Not testable from the sandbox: live-data flows against the real Supabase project.

### Supabase Control Center (2026-12-06)
New tab Admin > Site content > SUPABASE (`docs/SUPABASE_CONTROL_CENTER.md`).
- Migration `20261206200000_supabase_control_center.sql` (additive): `supabase_monitor_settings`, `supabase_usage_snapshots`, `supabase_usage_daily` (RLS admin only), `admin_supabase_db_stats()`, daily pg_cron job `supabase-usage-daily`.
- Edge Function `supabase-usage` (Management API, Metrics API, logs; 5-minute cache, 1-minute forced-refresh limit). Shared model `supabase/functions/_shared/usage-model.ts` (quotas, alerts, forecasts, costs) is used by the function and the page.
- Admin banner for usage alerts; Arabic and English; every figure labelled live, calculated, estimated, published, manual or unavailable.
- Log queries used by the function were run against the live project before shipping.
- Checks: typecheck, lint, 131 unit tests, build, 317 pgTAP (16 new), e2e for the new route.
- Needs the owner: apply the migration, deploy the function, set `SUPABASE_MANAGEMENT_TOKEN`.


### Question import and export (2026-12-08)
New page Question bank > Import or export (`/admin/questions/transfer`, `/trainer/questions/transfer`).
- Formats, read and written in the browser with no new dependency: Excel `.xlsx` (own ZIP/XML code on `CompressionStream`), CSV (UTF-8 BOM, `,` `;` or tab, formula guard), JSON (full, both languages), Moodle GIFT (multiple choice with one or several right answers, true/false, `$CATEGORY: TRACK/DOMAIN`), Moodle Aiken (one right answer). Code in `src/lib/exams/transfer/`.
- Import: check first (problems by line, preview), then insert in chunks of 100 with client-made ids; if a chunk's answers fail its questions are deleted again. Status is only `draft` or `review`; approval stays with exam managers (existing RLS and `check_question_status` trigger). Limits: 1,000 questions, 5 MB per file; 2 to 6 answers and at least one right one, as for approval; unknown certification codes and repeated questions are refused.
- Export: filters by status and track; admins get every question, trainers their own drafts/in review (RLS). GIFT/Aiken take a chosen language with fallback.
- Templates: Excel (with an Instructions sheet) and CSV.
- No migration: existing table grants and policies already cover it.
- Checks: typecheck, lint, 145 unit tests (14 new), build.

### Feature search (2026-12-08)
Site-wide search over the app's pages and features, in the header of every page (button, `Ctrl+K`/`⌘K`, or `/`).
- Registry `src/lib/search/features.ts`: 69 real routes (public site, account, student, trainer, organization, admin, including "new" and import/export pages). Titles and keywords in `Search.items` of both message files; words in either language match.
- Only lists what the person's roles may open, with the portal-guard rule (admins pass every role check; visitors see public pages and sign-in). The page guards and RLS stay the real protection.
- Arabic matching folds hamza/alef, ى/ي, ة/ه, diacritics and tatweel, and strips the article and common plural endings. Ranking: title start, title, keywords; own portal pages before public pages on a tie.
- Client-side only, no data queries and no migration. Accessible dialog (combobox + listbox, arrow keys, Enter, Esc), RTL.
- Checks: typecheck, lint, 225 unit tests (80 new, each href checked against `src/app`), build, e2e 156 passed (8 new, axe on the dialog).

### Add bank questions to an exam (2026-12-08)
The exam page only listed approved questions, so imported questions (always `draft`) never showed and the picker was hidden.
- Exam page > Questions: new "Add questions from the question bank" panel (`src/components/admin/exam-bank-importer.tsx`). Lists approved, draft and in-review bank questions not yet in the exam (up to 1,000), with search (Arabic-insensitive, also searches answers), status / certification / domain / difficulty filters, "select all shown", a preview of each question's answers with the right one marked, and the exam size against questions per attempt.
- "Approve drafts as they are added" (on by default): `addExamQuestions` approves the ticked complete drafts first, then adds them in the order shown. Incomplete questions can't be ticked. The `check_question_status` and `exam_questions` triggers still enforce exams.manage and completeness.
- Question bank list (admin): checkboxes, select all, and bulk Approve / Archive / Delete with a confirm step (`bulkQuestions`). Delete applies only to draft and in-review questions (they are never in an exam, since only approved ones can be added); approved and archived questions are skipped and counted, with a hint to archive instead (their answers are locked by `guard_question_answers`, and `exam_questions` / `exam_attempt_questions` restrict deletion). Approve skips incomplete questions.
- Trainer "My questions": checkboxes and bulk delete of own drafts (`trainerDeleteQuestions`; RLS allows nothing else).
- Exam page: checkboxes on the exam's question list and "Remove selected from the exam" (`removeExamQuestions`); past attempts keep their own question list.
- Choosing by group: the exam panel also filters by topic, by another exam (copy its questions) and by the day questions were added (one import = one day, Libya time).
- From the exam page, "Open the question bank to choose questions for this exam" goes to `/admin/questions?exam=<id>`; the bank list then has the exam preselected in "Add selected to the exam" (same `addExamQuestions`, drafts approved on add).
- Pure rules in `src/lib/exams/bank-picker.ts`; no migration.
- Checks: typecheck, lint, 234 unit tests (9 new), build; visual check through a temporary route, deleted before commit.

### Move/copy exam questions; answer explanations (2026-12-09)
- Exam page: "Copy or move selected to other exams" under the exam's question list (`transferExamQuestions`): tick questions, choose one or more target exams, copy or move. Only approved questions go in (trigger); duplicates in a target are skipped; a move removes them from the source after the insert. Past attempts keep their own list.
- Explanations (existing `explanation_ar/en`, shown on the result page when review is allowed; carried by Excel, CSV, JSON and GIFT `####` feedback, not by Aiken, which has no field for it):
  - Migration `20261209075207_explanation_editable_after_approval` (applied to the live project 2026-12-09 with the owner's go-ahead): `lock_approved_question` now locks only the stem, so explanations can be written after approval. Answer key stays locked. pgTAP: 2 new checks.
  - Editor: explanation fields stay editable on approved questions (read-only only when archived).
  - Question bank: "Explanation" column and a "No explanation" filter chip (`?noexpl=1`). Exam page: count of questions without one, with a link to that filter. Exam bank panel: preview shows the explanation or says it is missing.
- Checks: typecheck, lint, 235 unit tests, build; visual check through a temporary route, deleted before commit.

### Course tabs; each course has its own question bank (2026-12-09)
- PR #26: the admin course page has tabs (details, groups, payments, questions, exams, certificates, ratings); each list is filtered with `?course=<id>`. The six items left the top admin nav; their pages stay as the all-courses view.
- Course question bank: migration `20261209212858_question_bank_course` (applied to the live project 2026-12-09 with the owner's go-ahead) adds nullable `question_bank.course_id` (FK to courses, on delete set null, indexed) and backfills it from exam links where a question is used by one course only (all 39 live questions → PMP Exam Preparation). pgTAP: `160_question_bank_course` (6 checks).
- Course Questions tab: lists `course_id = <course>` only, keeps the status and "no explanation" chips, drops the certification chips and the full-bank link. "New question" and import from the tab put questions in that course's bank; export from the tab covers only that bank. The admin question form has a "Course bank" field (blank = shared bank); the trainer form leaves the course unchanged.
- Checks: typecheck, lint, 235 unit tests, build, pgTAP (325).

### Remove pathways, programs, organizations and certification tracks from admin (2026-12-09)
- The owner asked to remove these four admin tabs and move the fields not held anywhere else to their proper place. Live data before the change: 5 courses, 1 draft program (the 2026-12-09 cleanup had run), 0 organizations, 0 members, no pathway texts saved.
- Migration `20261209230000_course_fields_from_programs` (NOT yet applied; the owner runs it in the SQL editor): adds `courses.category_id`, `certification_code`, `audience_ar/en`, `level`, backfills them from each course's program (and the certification from the 4 exam-prep slugs), and makes `private.is_course_public` depend only on the course status. Nothing is dropped; `courses.program_id` stays required and new courses join the first program. pgTAP: `180_course_fields` (7) and the catalog visibility check updated.
- Course form: certification, category, level, audience. Course page: when a certification is linked, its name/description/active flag is edited there (old Certification tracks page).
- Removed: `/admin/pathways`, `/admin/programs/*`, `/admin/organizations/*`, `/admin/certifications`, their forms and actions, and the public `/programs/view`. The public catalog moved from `/programs` to `/courses` and lists courses with the same search, track and category filters; certification pages list their courses; course pages link to their certification and show level and audience.
- Pathway texts: the public pathway cards keep their built-in texts (no saved overrides existed). They mapped to course fields (description, objectives, prerequisites, duration, delivery, price, outline) except audience, now on the course.
- Kept: `programs`, `organizations`, `organization_members` tables and the org portal (`/org`) code; enrollment sponsor field hides itself without organizations.
- Checks: typecheck, lint, 229 unit tests, build, pgTAP (332), e2e catalog/hardening/organizations/feature-search.

### Remove the organization portal (2026-12-09)
- The owner asked to remove the organization portal (بوابة الجهة). Removed `/org` and its pages (overview, employees, courses, reports), `src/components/org`, `src/lib/org` (the generic CSV cell helper moved to `src/lib/csv.ts` for the question export), `src/lib/validation/organizations.ts`, the portal nav item, the search entries, the `Org`/`Orgs` messages and the robots entry.
- `org_admin` left the app's role lists: it is no longer a landing portal and can't be granted from Admin > Users. The role, its one live assignment, the `organizations`/`organization_members` tables and the `my_organizations`/`org_employee_progress` functions stay in the database until the owner decides on a cleanup.
- Checks: typecheck, lint, 216 unit tests, build, e2e foundation/feature-search/hardening.
### Trainer form: phone, email, one-language entry with automatic translation (2026-12-09)
- The owner asked for phone and email fields on the trainer form, and for entry in one language with the other filled by automatic translation that can be corrected.
- Migration `20261210000000_trainer_contacts` (NOT yet applied; the owner runs it in the SQL editor): new table `trainer_contacts` (trainer_id PK/FK on delete cascade, phone, email, checks, audit trigger), admin-only RLS. Kept apart from `trainer_profiles` because published profiles are readable by anyone. pgTAP: `190_trainer_contacts` (7).
- Reusable `BilingualScope` + `BilingualField` (src/components/ui/bilingual-field.tsx): the admin picks the input language (Arabic by default); each field shows one input and, beside it, the other language filled on blur by translation, editable before saving; a "Translate now" button re-translates. Inputs keep the `<name>_ar` / `<name>_en` names. Without translation the second field stays editable by hand and the form says translation is not enabled yet.
- Edge Function `translate` (NOT deployed): admin only, Claude API via the existing `AI_PROVIDER_API_KEY` secret (`AI_TRANSLATE_MODEL` optional, default claude-opus-5-5 at low effort with server-side refusal fallback). Text is neither stored nor logged. The key never reaches the browser.
- saveTrainer saves the profile, then upserts/deletes the contact row; before the migration, a save with phone/email reports `contactsNotReady` (profile still saved).
- Checks: typecheck, lint, unit tests, build, pgTAP, `deno check`; visual check through a temporary route, deleted before commit.

### Course form: pick the course from the course definitions (2026-12-09)
- The owner asked that the course title (AR/EN) and slug be drop-down menus, and that objectives and requirements (AR/EN) fill automatically from the course definitions instead of being typed. Audience and description stay free text.
- Reading taken: "course definitions" (التعريف بالدورات) is a fixed list of courses. No such list existed, so `src/lib/admin/course-definitions.ts` holds it as an app constant, seeded from the 5 live courses (titles, slugs, certification code from the slug). No objectives or requirements exist anywhere (all 5 courses have none), so they stay empty until the owner supplies them; nothing was invented. No migration.
- Form: a title drop-down and a slug drop-down, linked to one definition; picking one fills both titles and the slug, and preselects the certification. Definitions that already have a course are disabled on the new-course form. Objectives and requirements show read-only from the definition.
- Server (`saveCourse`): a new course must name a definition; its titles, objectives and requirements come from the definition, whatever was posted. Editing keeps the course's current objectives and requirements unless the admin presses "Replace with the definition's text"; a course whose slug has no definition keeps its own title and slug.
- Checks: typecheck, lint, 234 unit tests (new `course-definitions`), build; form checked in a temporary route (removed before commit).

### Remove certification tracks and categories; fix the five courses' order (2026-12-10)
- The owner asked to remove certification tracks (مسارات الشهادات) and categories (التصنيفات) entirely, and to show the five courses everywhere in a fixed order with fixed titles.
- Course definitions (`src/lib/admin/course-definitions.ts`) hold the five titles and `sort_order` 1–5; saving a course applies them. Admin list, catalog, home and the interest form follow that order. Admin list column renamed to "إسم الدورة".
- Removed: public `/certifications` pages, the home pathway cards and track panel (the hero panel now lists the five courses, linking to a course page once published, else to the interest form), categories admin page, catalog track/category filters, course certification/category fields, PMI badge images, the question certification field, filters and import/export column (old files with that column still import; the column is ignored; GIFT categories give the domain only). Question bank "all courses" view shows the course instead of the certification.
- Interest form: picks one of the five courses (`interest: <slug>`); Admin > Requests filters by course.
- Migration `20261210010000_remove_certifications_categories` (NOT applied; the owner runs it after the merge): sets titles and order, backs up into schema `backup`, drops `courses/programs.certification_code, category_id`, `question_bank.certification_code`, and the `professional_certifications` and `program_categories` tables. pgTAP 341.
- Checks: typecheck, lint, 218 unit tests, build, full e2e (140), pgTAP.

## 2026-12-10 — Home page: course list under the hero

- The numbered list of the five courses moved out of the hero's side panel into its own section, «الدورات التدريبية», directly under the hero, as a grid of numbered cards.
- The hero is now one column. The "upcoming courses" section was removed because it repeated the same courses.
- No migration.

## 2026-12-10 — Home page: course list under the ATP panel

- The «الدورات التدريبية» section now comes after the PMI Authorized Training Partner panel. No migration.

## 2026-12-10 — Free learning: PMBOK 8 definition of a project

- The «ما المشروع؟» card on /free now reads «المشروع: مبادرة مؤقتة تُنفذ في سياق فريد لإنشاء قيمة.» (the owner's wording of the PMBOK Guide Eighth Edition definition). The English card reads "a temporary initiative in a unique context undertaken to create value." This was the only place in the code or the live database with a definition of a project. Text only, no migration.

## 2026-12-10 — Group codes: no format rules

- The owner asked to drop every rule on the group code. The form now accepts any text: no character set, no minimum or maximum length, and the input direction follows the text. The code is still required and unique.
- Migration 20261210020000_group_code_free_text drops `course_groups_code_check`. It is NOT applied yet: the auto-mode classifier blocked apply_migration, so the owner runs project-files/scripts/group-code-free-text-2026-12-10.sql. pgTAP 200 covers it.

## 2026-12-11 — Faster responses

- The owner reported long delays. Measured: every database query takes a few milliseconds, and the Supabase logs show 100–600 ms per request from Tripoli to eu-west-1. The delay was the number of round trips made one after another, not the database.
- React's `cache()` does nothing in the browser, so repeated reads were sent again. `src/lib/runtime/browser-cache.ts` shares in-flight reads and keeps public reads for 60 s; any save (revalidatePath) and sign-in or sign-out clear it.
- The signed-in user (profile + roles) is kept for 2 minutes instead of 4 s, and for the tab in sessionStorage, re-read behind the page. Supabase's public signing keys are kept in localStorage for 6 h, so getClaims no longer fetches them on every page load. RLS still checks every read and write.
- A page the visitor already opened is shown at once from its last result while fresh data loads (AsyncElement keeps up to 60 results for 10 minutes; cleared by saves and sign-in/out).
- A loading bar shows while pages read or forms save. The course page reads the course and the user together. Sign-in reuses the user lookup for the next page.
- When `courses.logo_path` is missing (logo migration not run), the failed request is remembered for the visit instead of repeated on every page.
- Browser check with 300 ms added to every Supabase request: revisiting a page 330–350 ms → 20–40 ms; reopening the admin dashboard 1,034 → 422 ms; course page signed in 1,021 → 723 ms. No migration.

## 2026-12-11 — Trainer portal folded into the admin dashboard

- The owner asked to delete the trainer portal and move all its features into the admin dashboard without duplication. `/trainer` is gone; its old addresses redirect (query kept) to the admin pages.
- Trainers now sign in to `/admin`. A trainer without the admin role sees only: overview (their schedule and groups), Training (sessions and attendance, my groups, materials, reports as sub-tabs), proposed questions (`/admin/questions`, same address as the admin review page, showing their own questions), the AI tutor chat (`/admin/tutor`) and their permissions. Every other admin page shows "no access" (`src/lib/permissions/admin-access.ts`).
- No duplicate screens: questions new/edit/import, permissions and the overview each have one admin address that shows the trainer's version to a trainer. Admins get the Training tab too (all groups, as before via `trainer_groups(p_all)`).
- Enforcement is unchanged: RLS and the trainer_* RPCs still limit trainers to their own groups and questions. No migration, no data or role changed.
## 2026-12-11 — Registration & Payment Officer role (مسؤول التسجيل والتحصيل)

- New role `registrar` on the existing roles/permissions tables, with three new permissions: `registrations.manage` and `payments.record` (registrar and admin) and `receipts.void` (admin only). No existing role lost or gained anything else; pgTAP 220 checks the student, trainer and org_admin matrix exactly.
- The officer writes only through security-definer RPCs (`registrar_*`, `void_receipt` for admins) that check the permission and the rules: open groups only, trainee accounts only (never staff), the fee is the published price, no payment above the balance or without a fee, a reason to reject. New policies are select-only, so direct API writes are refused.
- `payment_receipts`: one receipt per approved payment, issued by a trigger (also for payments the admin records or approves), number `RCPT-YYYY-NNNNNN` from a locked per-year counter (gapless, unique). Receipts keep a snapshot of names and amounts, cannot be updated or deleted (trigger, even for the owner role), and can only be voided by `receipts.void` with a reason, which marks the payment rejected; a payment with a valid receipt cannot change status otherwise. View `enrollment_balances` gives unpaid / partial / paid.
- Audit: enrollments, payments and receipts were already audited; registration request status/notes and trainee name/phone changes are now audited too.
- Section «التسجيل والتحصيل» inside the admin dashboard at `/admin/registration` (one tab with five sub-tabs; after PR 59 folded the trainer portal into the dashboard, the officer's pages moved there too; a registrar without other roles sees only this tab and their permissions, and the side menu links straight to it): dashboard (counts only, no revenue), registration requests (form requests, trainee enrollment requests, new accounts), trainees (create account, enroll, edit name/phone), record payments (and confirm reported transfers), receipts (print / save as PDF, admin void). Trainee accounts are created with the publishable key on a separate client that keeps no session (the sign-up trigger gives the student role).
- Admin: the role appears in Roles & permissions (card, matrix column, section cards) and can be granted from Users. Migration 20261211215700_registration_payment_officer APPLIED live; the owner's admin account also holds the role.

## 2026-12-12 — Registration & payments: the full system

- The owner's full brief for the officer's panel, built on the role above without new tables or accounts. Migration 20261212002702_registrar_full_system APPLIED live (additive: `payments.corrects_payment_id`, `payment_receipts.notes` and `replaces_receipt_id`, new functions, two protective triggers). pgTAP 230 (36 checks) covers it.
- Two registration paths. A self-registered trainee is found by name, phone or email. Before the officer creates an account, `registrar_find_accounts` checks the email AND the phone (compared on the last 9 digits, so 091…, +218 91… and 00218 91… match); an existing trainee account is opened instead of creating a duplicate, and a staff account is refused without showing its details.
- Course first, then the course's groups with their state: open (seats left), full (seats taken = capacity) or closed (any other status). Full and closed groups are shown but cannot be picked, and the database refuses them (`group_full`, `group_closed`). Each enrollment shows its date and whether the trainee registered themself or which staff member did.
- New pages: Enrollments (search by name, phone, email, course, group; filter by course, group, status and payment status) and Courses & groups (read-only: dates, seats, state, published fee, payment counts). Payments gains a payment history with receipt, who approved and when; search on payments and receipts also covers phone, email, course and receipt number.
- Dashboard: total trainees, total enrollments, new trainees (30 days), total due / collected / remaining (active enrollments; collected = approved payments), full / partial / unpaid counts, enrollments by course and by group. The first brief excluded revenue from the officer's dashboard; the owner's new brief asks for these totals, so they are shown.
- Receipts also show the trainee's account number (first 10 characters of the account id), the group on its own line, the payment note, the staff member who approved the payment and, for a correction, the receipt it replaces.
- An approved payment can no longer be deleted or have its amount, method, date or reference changed, even by the database owner (trigger). A correction is an admin step (`correct_payment`, receipts.void): the original receipt stays, voided with the reason, and the corrected payment gets a new receipt linked to it. Every step is in the audit log with the user and time.
- Live check (2026-12-12): the one open group PMP-2027-01 has no published price, so its 2 enrollments have no fee and no payment can be recorded until the admin publishes a price. Officer-created accounts still depend on the Supabase SMTP fix (sign-up sends a confirmation email).

## 2026-12-12 — Registrar dashboard: amount due = what is still owed

- The owner's rule: «الرسوم المستحقة تساوي القيمة في عدد المنتسبين الذين لم يدفعوا». `total_due` is now the sum of balances: the full fee of every unpaid enrollment plus the remaining balance of partial payers; enrollments paid in full add nothing. The sum of all fees moves to `total_fees` (shown as its own card). Migration 20261212021121_registrar_due_is_unpaid (function only) APPLIED live. Live check: PMP-2027-01, 2 unpaid enrollments × 4000 → due 8000, collected 0. pgTAP 230 adds the "2 unpaid × fee" case.
