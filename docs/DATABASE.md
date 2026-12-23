# Database and migrations

Supabase project `dztwkupcvjkvaqauvrsx` (eu-west-1, Postgres 17). Every change goes through a numbered file in `supabase/migrations/`. Never edit an applied migration; add a new one. Every migration has pgTAP tests in `supabase/tests/database/` (run `pnpm test:db`, or `supabase test db` in CI).

> The management and trainee screens were removed before a rebuild. The tables,
> functions and policies described here are unchanged.

## Rules that hold everywhere
- Row Level Security is on for every table in `public`. Visitors (`anon`) read only published catalog content and call `verify_certificate`.
- Permissions are checked in the database, not only in the UI: `private.has_role`, `private.has_permission` (admins hold every permission), `private.owns_enrollment`. These helpers live in the `private` schema, which the Data API does not expose.
- Column grants limit what clients can write (for example, trainees cannot set `enrollments.status`).
- Sensitive writes go through `security definer` functions with `set search_path = ''`. Sensitive changes are written to `audit_logs` by `private.audit_row`.
- Grading, exam timing, seat counting, certificate issue and the AI daily limit are all enforced in the database.

## Migrations (apply in order)
| File | Content |
|---|---|
| 20261204003554_identity_and_access | profiles, roles, permissions, user_roles, audit_logs, last-admin guard |
| 20261204003607_reference_roles_permissions | role and permission reference data |
| 20261204044653_advisor_fixes | Supabase advisor fixes |
| 20261204053626_catalog_and_content | categories, certifications, programs, courses, modules, groups, delivery options, pricing, articles, site settings, requests |
| 20261204100911_enrollment_and_payments | enrollments, payments, notifications, seat counting, `enroll_in_group` |
| 20261204102012_learning | lessons, resources, progress, `course_outline`, `my_course_progress` |
| 20261204104033_exams | question bank, exams, attempts, responses, server-side grading |
| 20261204120039_exam_attempt_items | per-attempt question snapshot |
| 20261204120412_exam_auto_close | pg_cron job that closes expired attempts |
| 20261204121429_trainer_portal | group trainers, attendance, materials, trainer roster and results |
| 20261204123951_certificates | issued certificates, `issue_certificate`, `revoke_certificate`, `verify_certificate` |
| 20261204130125_organizations | organizations, members, `my_organizations`, `org_employee_progress` |
| 20261204145813_dashboard_ratings_tutor | course ratings, AI usage, `admin_dashboard`, AI tutor limits |
| 20261214232216_direct_payment_receipts | `registrar_direct_payment` (full or partial), cheque / card / mobile payment methods, any approved payment confirms the enrollment, receipt verification code and `verify_receipt` |

## Tables (41)
Identity: `profiles`, `roles`, `permissions`, `role_permissions`, `user_roles`, `audit_logs`.
Catalog: `program_categories`, `professional_certifications`, `programs`, `courses`, `course_modules`, `course_pricing`, `course_delivery_options`, `course_groups`, `group_sessions`, `group_trainers`, `group_materials`, `articles`, `site_settings`.
Learning: `lessons`, `lesson_resources`, `lesson_progress`, `attendance`.
Registration: `enrollments`, `payments`, `notifications`, `registration_requests`, `contact_requests`, `quotation_requests`.
Exams: `question_bank`, `question_answers`, `exams`, `exam_questions`, `exam_attempts`, `exam_attempt_questions`, `exam_responses`.
Certificates: `issued_certificates`.
Organizations: `organizations`, `organization_members`.
Feedback and tutor: `course_ratings`, `ai_usage` (counts only, never conversation text).

## Public functions (RPC)
Registration: `enroll_in_group`, `group_seats_left`. Learning: `course_outline`, `my_course_progress`, `group_session_links` (meeting links have no column grant, always use this). Exams: `my_exams`, `start_exam_attempt`, `save_exam_response`, `submit_exam_attempt`, `attempt_items`, `attempt_questions`, `attempt_review`. Trainer: `trainer_groups`, `trainer_group_roster`, `trainer_group_exam_results`. Certificates: `issue_certificate`, `revoke_certificate`, `verify_certificate`. Organizations: `my_organizations`, `org_employee_progress`. Admin: `admin_list_users`, `admin_user_email`, `admin_dashboard`, `admin_ai_usage`. Tutor: `ai_usage_today`, `ai_claim_message`, `ai_record_tokens`.

## Working with types
`python3 scripts/db/gen-types.py` writes `src/lib/supabase/database.types.ts` by hand-maintained mapping. Do not run Prettier on that file.

## Adding a migration
1. Write `supabase/migrations/<timestamp>_<name>.sql` (avoid `DROP` when applying through the MCP tool, it asks for a confirmation that can time out).
2. Add a pgTAP test file with RLS checks for every role that can reach the new objects.
3. `pnpm test:db`, then apply to the project and rename the local file to the version Supabase assigned.
4. Regenerate types, run `pnpm check`.
