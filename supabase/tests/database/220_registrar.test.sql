-- Registration & Payment Officer (migration 20261211215700): the acceptance tests of the brief, section 9.
begin;
select plan(47);

insert into auth.users (id, email, raw_user_meta_data) values
  ('e1111111-1111-1111-1111-111111111111', 'r-admin@test.local', '{}'),
  ('e2222222-2222-2222-2222-222222222222', 'r-officer@test.local', '{"full_name_ar":"موظف التسجيل"}'),
  ('e3333333-3333-3333-3333-333333333333', 'r-trainee@test.local', '{"full_name_ar":"متدرب أول"}'),
  ('e4444444-4444-4444-4444-444444444444', 'r-trainer@test.local', '{}');
insert into public.user_roles (user_id, role_code) values
  ('e1111111-1111-1111-1111-111111111111', 'admin'),
  ('e2222222-2222-2222-2222-222222222222', 'registrar'),
  ('e4444444-4444-4444-4444-444444444444', 'trainer');

create function pg_temp.as_user(p uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', p, 'role', 'authenticated')::text, true);
end $$;
create function pg_temp.reset_role() returns void language plpgsql as $$
begin
  perform set_config('role', 'postgres', true);
  perform set_config('request.jwt.claims', '', true);
end $$;
grant execute on all functions in schema pg_temp to anon, authenticated;

-- ---------------------------------------------------------------- role and matrix
select is((select name_en from public.roles where code = 'registrar'), 'Registration and collection manager',
  'the registrar role exists');
select results_eq(
  $$ select permission_code from public.role_permissions where role_code = 'registrar' order by 1 $$,
  array['payments.record', 'profile.update_own', 'registrations.manage'],
  'the officer holds only the three permissions of the role');
select is((select count(*)::int from public.role_permissions where role_code = 'admin')
          , (select count(*)::int from public.permissions), 'the admin still holds every permission');

-- ---------------------------------------------------------------- admin sets up a course, a price and groups
select pg_temp.as_user('e1111111-1111-1111-1111-111111111111');
insert into public.programs (id, slug, title_ar, title_en, status) values
  ('e0000000-0000-0000-0000-000000000001', 'r-prog', 'برنامج', 'Program', 'published');
insert into public.courses (id, program_id, slug, title_ar, title_en, status) values
  ('e0000000-0000-0000-0000-0000000000c1', 'e0000000-0000-0000-0000-000000000001', 'r-course', 'دورة التسجيل', 'Registration course', 'published');
update public.courses set first_payment_percent = 40 where id = 'e0000000-0000-0000-0000-0000000000c1';
insert into public.course_pricing (id, course_id, delivery_option_id, amount_lyd, is_published) values
  ('e0000000-0000-0000-0000-0000000000a1', 'e0000000-0000-0000-0000-0000000000c1', null, 1000, true);
insert into public.course_groups (id, course_id, code, capacity, status) values
  ('e0000000-0000-0000-0000-0000000000f1', 'e0000000-0000-0000-0000-0000000000c1', 'R-OPEN', 10, 'open'),
  ('e0000000-0000-0000-0000-0000000000f2', 'e0000000-0000-0000-0000-0000000000c1', 'R-DRAFT', 10, 'draft');
select pg_temp.reset_role();
insert into public.registration_requests (id, course_id, name, email) values
  ('e0000000-0000-0000-0000-0000000000b1', 'e0000000-0000-0000-0000-0000000000c1', 'زائر', 'visitor@test.local'),
  ('e0000000-0000-0000-0000-0000000000b2', 'e0000000-0000-0000-0000-0000000000c1', 'زائر ثان', 'visitor2@test.local');

-- ---------------------------------------------------------------- 1. accept a registration request
select pg_temp.as_user('e2222222-2222-2222-2222-222222222222');
select is((select count(*)::int from public.registration_requests), 2, 'the officer sees registration requests');
select lives_ok($$ select public.registrar_handle_request('e0000000-0000-0000-0000-0000000000b1', 'contacted', 'اتصلنا به') $$,
  'the officer moves a request to under review with a note');
select throws_ok($$ select public.registrar_handle_request('e0000000-0000-0000-0000-0000000000b2', 'closed', '') $$,
  'P0001', 'A reason is required', 'rejecting needs a reason');
select lives_ok($$ select public.registrar_handle_request('e0000000-0000-0000-0000-0000000000b2', 'closed', 'لا توجد مقاعد') $$,
  'the officer rejects a request with a reason');
update public.registration_requests set status = 'new' where id = 'e0000000-0000-0000-0000-0000000000b2';
select is((select status from public.registration_requests where id = 'e0000000-0000-0000-0000-0000000000b2'), 'closed',
  'a direct update of a request changes nothing (only the RPC writes)');

-- ---------------------------------------------------------------- 2. create a trainee account (sign-up creates profile + student role)
select pg_temp.reset_role();
insert into auth.users (id, email, raw_user_meta_data) values
  ('e5555555-5555-5555-5555-555555555555', 'visitor@test.local', '{"full_name_ar":"زائر"}');
select pg_temp.as_user('e2222222-2222-2222-2222-222222222222');
select results_eq(
  $$ select email from public.registrar_list_trainees(null, true) order by 1 $$,
  array['r-trainee@test.local', 'visitor@test.local'],
  'new accounts without an enrollment are listed; staff accounts never are');
select lives_ok($$ select public.registrar_enroll('e5555555-5555-5555-5555-555555555555',
  'e0000000-0000-0000-0000-0000000000f1', 'e0000000-0000-0000-0000-0000000000b1', null) $$,
  'the officer enrolls the new trainee and accepts the request');
select is((select status from public.registration_requests where id = 'e0000000-0000-0000-0000-0000000000b1'), 'converted',
  'the request is marked accepted');
select is((select amount_due_lyd from public.enrollments where user_id = 'e5555555-5555-5555-5555-555555555555'),
  1000.00::numeric, 'the fee is the published price');
select throws_ok($$ select public.registrar_enroll('e3333333-3333-3333-3333-333333333333',
  'e0000000-0000-0000-0000-0000000000f2', null, null) $$, 'P0001', 'This group is not open for enrollment',
  'only open groups can be used');
select throws_ok($$ select public.registrar_enroll('e4444444-4444-4444-4444-444444444444',
  'e0000000-0000-0000-0000-0000000000f1', null, null) $$, 'P0001', 'Only trainee accounts can be enrolled here',
  'staff accounts cannot be enrolled by the officer');
select lives_ok($$ select public.registrar_update_trainee('e5555555-5555-5555-5555-555555555555', 'زائر محدث', 'Visitor', '+218 91 0000000') $$,
  'the officer edits a trainee''s basic data');
select throws_ok($$ select public.registrar_update_trainee('e4444444-4444-4444-4444-444444444444', 'x', 'x', null) $$,
  'P0001', 'Only trainee accounts can be edited here', 'the officer cannot edit a trainer account');
select throws_ok($$ select public.registrar_update_trainee('e1111111-1111-1111-1111-111111111111', 'x', 'x', null) $$,
  'P0001', 'Only trainee accounts can be edited here', 'the officer cannot edit an admin account');
select throws_ok($$ delete from public.profiles where id = 'e5555555-5555-5555-5555-555555555555' $$,
  '42501', null, 'the officer cannot delete a trainee account');
select is_empty($$ select 1 from public.profiles where id = 'e4444444-4444-4444-4444-444444444444' $$,
  'the officer cannot read staff profiles');

-- the trainee's self-enrollment request is accepted
select pg_temp.as_user('e3333333-3333-3333-3333-333333333333');
select lives_ok($$ select public.enroll_in_group('e0000000-0000-0000-0000-0000000000f1') $$, 'a trainee enrolls themself');
select pg_temp.as_user('e2222222-2222-2222-2222-222222222222');
select lives_ok($$ select public.registrar_decide_enrollment(
  (select id from public.enrollments where user_id = 'e3333333-3333-3333-3333-333333333333'), 'confirmed', null) $$,
  'the officer accepts a pending enrollment request');

-- ---------------------------------------------------------------- 3. record a payment and issue a receipt
select is((select payment_status from public.enrollment_balances where user_id = 'e5555555-5555-5555-5555-555555555555'),
  'unpaid', 'before any payment the status is unpaid');
select throws_ok($$ select public.registrar_record_payment(
  (select id from public.enrollments where user_id = 'e5555555-5555-5555-5555-555555555555'), 1500, 'cash', current_date) $$,
  'P0001', 'The amount is more than the balance', 'the officer cannot take more than the balance');
select lives_ok($$ select public.registrar_record_payment(
  (select id from public.enrollments where user_id = 'e5555555-5555-5555-5555-555555555555'), 400, 'cash', current_date, null, null) $$,
  'the officer records a cash payment');
select is((select payment_status from public.enrollment_balances where user_id = 'e5555555-5555-5555-5555-555555555555'),
  'partial', 'a part payment makes the status partial');
select matches((select receipt_no from public.payment_receipts where trainee_id = 'e5555555-5555-5555-5555-555555555555'),
  '^RCPT-[0-9]{4}-000001$', 'a receipt with the first serial number is issued');
select is((select row(amount_due_lyd, amount_paid_lyd, total_paid_lyd, balance_lyd, course_title_ar, trainee_name_ar, issued_by_name_ar)::text
           from public.payment_receipts where trainee_id = 'e5555555-5555-5555-5555-555555555555'),
  row(1000.00, 400.00, 400.00, 600.00, 'دورة التسجيل', 'زائر محدث', 'موظف التسجيل')::text,
  'the receipt holds the fee, amount, balance, course, trainee and issuer');
select lives_ok($$ select public.registrar_record_payment(
  (select id from public.enrollments where user_id = 'e5555555-5555-5555-5555-555555555555'), 600, 'bank_transfer', current_date, 'TRX-77', null) $$,
  'the officer records the rest by bank transfer with a reference');
select is((select payment_status from public.enrollment_balances where user_id = 'e5555555-5555-5555-5555-555555555555'),
  'paid', 'the full amount makes the status paid');
select results_eq($$ select right(receipt_no, 6) from public.payment_receipts order by receipt_no $$,
  array['000001', '000002'], 'receipt numbers are sequential and unique');
select throws_ok($$ insert into public.payments (enrollment_id, amount_lyd, method, status)
  select id, 10, 'cash', 'approved' from public.enrollments limit 1 $$, '42501', null,
  'the officer cannot insert a payment directly');

-- ---------------------------------------------------------------- 4. cannot change or delete an issued receipt or payment
select throws_ok($$ update public.payment_receipts set amount_paid_lyd = 1 where receipt_no like '%000001' $$,
  '42501', null, 'the officer cannot edit an issued receipt');
select throws_ok($$ delete from public.payment_receipts $$, '42501', null, 'the officer cannot delete an issued receipt');
update public.payments set status = 'rejected';
select is((select count(*)::int from public.payments where status = 'approved'), 2,
  'the officer cannot change a recorded payment');
select throws_ok($$ select public.void_receipt((select id from public.payment_receipts where receipt_no like '%000001'), 'wrong amount') $$,
  '42501', null, 'the officer cannot void a receipt (refunds/cancellations are not theirs)');
select pg_temp.reset_role();
select throws_ok($$ update public.payment_receipts set reference = 'x' $$, 'P0001', 'Issued receipts cannot be changed',
  'even the database owner cannot edit a receipt');
select throws_ok($$ delete from public.payment_receipts $$, 'P0001', 'Issued receipts cannot be deleted',
  'even the database owner cannot delete a receipt');

-- ---------------------------------------------------------------- 5. cannot change course fees
select pg_temp.as_user('e2222222-2222-2222-2222-222222222222');
update public.course_pricing set amount_lyd = 1 where id = 'e0000000-0000-0000-0000-0000000000a1';
update public.enrollments set amount_due_lyd = 1;
select pg_temp.reset_role();
select is((select amount_lyd from public.course_pricing where id = 'e0000000-0000-0000-0000-0000000000a1'), 1000.00::numeric,
  'the officer cannot change a course price');
select is((select count(*)::int from public.enrollments where amount_due_lyd = 1), 0,
  'the officer cannot change an enrollment fee');

-- ---------------------------------------------------------------- 6. no system settings, users, roles or audit
select pg_temp.as_user('e2222222-2222-2222-2222-222222222222');
select throws_ok($$ insert into public.site_settings (key, value_ar) values ('x.y', 'x') $$, '42501', null,
  'the officer cannot write site settings');
select throws_ok($$ insert into public.user_roles (user_id, role_code) values ('e2222222-2222-2222-2222-222222222222', 'admin') $$,
  '42501', null, 'the officer cannot grant roles');
select is((select count(*)::int from public.admin_list_users(null, 200) where roles <> array['student']), 0,
  'the officer lists trainee accounts only, never staff');
select is_empty($$ select 1 from public.audit_logs $$, 'the officer cannot read the audit log');

-- ---------------------------------------------------------------- admin voids with a documented reason
select pg_temp.as_user('e1111111-1111-1111-1111-111111111111');
select lives_ok($$ select public.void_receipt((select id from public.payment_receipts where receipt_no like '%000002'), 'Transfer bounced') $$,
  'an admin voids a receipt with a reason');
select is((select payment_status from public.enrollment_balances where user_id = 'e5555555-5555-5555-5555-555555555555'),
  'partial', 'the voided payment no longer counts toward the balance');
select pg_temp.reset_role();
select ok((select count(*) from public.audit_logs where entity in ('payment_receipts', 'payments', 'enrollments', 'registration_requests')) >= 8,
  'acceptance, rejection, enrollment, payments, receipts and the void are in the audit log');

-- ---------------------------------------------------------------- 7. existing roles unchanged
select set_eq($$ select role_code, permission_code from public.role_permissions where role_code in ('student', 'trainer', 'org_admin') $$,
  $$ values ('student', 'profile.update_own'), ('student', 'enrollments.self'), ('student', 'exams.take'),
            ('trainer', 'profile.update_own'), ('trainer', 'groups.teach'), ('trainer', 'attendance.record'),
            ('trainer', 'ai_tutor.use'), ('trainer', 'questions.propose'),
            ('trainer', 'catalog.manage'), ('trainer', 'exams.manage'),
            ('org_admin', 'profile.update_own'), ('org_admin', 'organizations.view_own') $$,
  'student, trainer and org_admin permissions are exactly as before');

select * from finish();
rollback;
