-- Registration & payments, full brief (migration 20261212002702): registration paths,
-- groups by state, lists and search, dashboard totals, receipts and corrections.
begin;
select plan(38);
-- These flows were written for one officer doing both jobs: give both here.
insert into public.role_permissions (role_code, permission_code) values ('registrar', 'payments.record');

insert into auth.users (id, email, raw_user_meta_data) values
  ('f1111111-1111-1111-1111-111111111111', 'f-admin@test.local', '{"full_name_ar":"المدير"}'),
  ('f2222222-2222-2222-2222-222222222222', 'f-officer@test.local', '{"full_name_ar":"موظف التحصيل"}'),
  ('f3333333-3333-3333-3333-333333333333', 'f-self@test.local', '{"full_name_ar":"متدرب ذاتي"}'),
  ('f4444444-4444-4444-4444-444444444444', 'f-trainer@test.local', '{}'),
  ('f6666666-6666-6666-6666-666666666666', 'f-student@test.local', '{"full_name_ar":"طالب آخر"}');
insert into public.user_roles (user_id, role_code) values
  ('f1111111-1111-1111-1111-111111111111', 'admin'),
  ('f2222222-2222-2222-2222-222222222222', 'registrar'),
  ('f4444444-4444-4444-4444-444444444444', 'trainer');
update public.profiles set phone = '0912345678' where id = 'f3333333-3333-3333-3333-333333333333';
update public.profiles set phone = '+218 92 7654321' where id = 'f4444444-4444-4444-4444-444444444444';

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

-- course, price and three groups: open, full (capacity 1), closed
select pg_temp.as_user('f1111111-1111-1111-1111-111111111111');
insert into public.programs (id, slug, title_ar, title_en, status) values
  ('f0000000-0000-0000-0000-000000000001', 'f-prog', 'برنامج', 'Program', 'published');
insert into public.courses (id, program_id, slug, title_ar, title_en, status) values
  ('f0000000-0000-0000-0000-0000000000c1', 'f0000000-0000-0000-0000-000000000001', 'f-course', 'إدارة المشاريع الاحترافية', 'Professional PM', 'published');
insert into public.course_pricing (course_id, delivery_option_id, amount_lyd, is_published) values
  ('f0000000-0000-0000-0000-0000000000c1', null, 2000, true);
insert into public.course_groups (id, course_id, code, capacity, status) values
  ('f0000000-0000-0000-0000-0000000000f1', 'f0000000-0000-0000-0000-0000000000c1', 'F-OPEN', 10, 'open'),
  ('f0000000-0000-0000-0000-0000000000f2', 'f0000000-0000-0000-0000-0000000000c1', 'F-FULL', 1, 'open'),
  ('f0000000-0000-0000-0000-0000000000f3', 'f0000000-0000-0000-0000-0000000000c1', 'F-CLOSED', 10, 'closed'),
  ('f0000000-0000-0000-0000-0000000000f4', 'f0000000-0000-0000-0000-0000000000c1', 'F-DRAFT', 10, 'draft');
select pg_temp.reset_role();

-- ---------------------------------------------------------------- path 1: a self-registered trainee is found, not duplicated
select pg_temp.as_user('f2222222-2222-2222-2222-222222222222');
select results_eq(
  $$ select id, match_email, match_phone from public.registrar_find_accounts('F-Self@test.local', null) $$,
  $$ values ('f3333333-3333-3333-3333-333333333333'::uuid, true, false) $$,
  'the duplicate check finds the self-registered account by email, any case');
select results_eq(
  $$ select id, match_email, match_phone from public.registrar_find_accounts('new@test.local', '+218 91 234 5678') $$,
  $$ values ('f3333333-3333-3333-3333-333333333333'::uuid, false, true) $$,
  'the duplicate check finds the same account by phone written another way');
select results_eq(
  $$ select id, email, is_trainee, match_phone from public.registrar_find_accounts('', '00218927654321') $$,
  $$ values (null::uuid, null::text, false, true) $$,
  'a staff account is reported as taken without its details');
select is_empty($$ select 1 from public.registrar_find_accounts('nobody@test.local', '0911111111') $$,
  'no match for a new email and phone');
select results_eq(
  $$ select id from public.registrar_list_trainees('0912345678') $$,
  array['f3333333-3333-3333-3333-333333333333'::uuid],
  'the officer finds the self-registered trainee by phone');

-- ---------------------------------------------------------------- groups with state
select results_eq(
  $$ select code, state, fee_lyd from public.registrar_groups('f0000000-0000-0000-0000-0000000000c1') order by code $$,
  $$ values ('F-CLOSED', 'closed', 2000.00::numeric), ('F-FULL', 'open', 2000.00::numeric), ('F-OPEN', 'open', 2000.00::numeric) $$,
  'groups of the course with state and fee; drafts are not listed');
select lives_ok($$ select public.registrar_enroll('f6666666-6666-6666-6666-666666666666', 'f0000000-0000-0000-0000-0000000000f2', null, null) $$,
  'the officer enrolls a trainee in the last seat');
select is((select state from public.registrar_groups(null, 'F-FULL')), 'full', 'a group with no seats left shows as full');
select throws_ok($$ select public.registrar_enroll('f3333333-3333-3333-3333-333333333333', 'f0000000-0000-0000-0000-0000000000f2', null, null) $$,
  'P0001', 'This group is full', 'a full group refuses another trainee');
select throws_ok($$ select public.registrar_enroll('f3333333-3333-3333-3333-333333333333', 'f0000000-0000-0000-0000-0000000000f3', null, null) $$,
  'P0001', 'This group is not open for enrollment', 'a closed group refuses enrollment');

-- ---------------------------------------------------------------- enrollment records date and staff
select pg_temp.as_user('f3333333-3333-3333-3333-333333333333');
select lives_ok($$ select public.enroll_in_group('f0000000-0000-0000-0000-0000000000f1') $$, 'a trainee enrolls themself');
select pg_temp.as_user('f2222222-2222-2222-2222-222222222222');
select results_eq(
  $$ select group_code, self_registered, registered_by_ar from public.registrar_list_enrollments() order by group_code $$,
  $$ values ('F-FULL', false, 'موظف التحصيل'), ('F-OPEN', true, null::text) $$,
  'each enrollment shows whether it was self-registered or by which staff member');
select is((select count(*)::int from public.registrar_list_enrollments('إدارة المشاريع')), 2, 'enrollments are searchable by course name');
select is((select count(*)::int from public.registrar_list_enrollments('091 234 5678')), 1, 'enrollments are searchable by phone');
select is((select count(*)::int from public.registrar_list_enrollments('f-self@')), 1, 'enrollments are searchable by email');
select is((select count(*)::int from public.registrar_list_enrollments(null, null, null, null, 'unpaid')), 2,
  'enrollments filter by payment status');

select is((select d ->> 'total_due' from public.registrar_dashboard() d), '4000.00',
  'before any payment, amount due = fee x number of trainees who have not paid (2 x 2000)');

-- ---------------------------------------------------------------- payments: partial, full, receipt fields, history
select lives_ok($$ select public.registrar_record_payment(
  (select id from public.enrollments where user_id = 'f3333333-3333-3333-3333-333333333333'), 500, 'cash', current_date, null, 'الدفعة الأولى') $$,
  'a partial cash payment is recorded after the money was received');
select is((select notes from public.payment_receipts where trainee_id = 'f3333333-3333-3333-3333-333333333333'),
  'الدفعة الأولى', 'the receipt carries the payment note');
select is((select row(group_code, amount_due_lyd, amount_paid_lyd, balance_lyd, issued_by_name_ar)::text
           from public.payment_receipts where trainee_id = 'f3333333-3333-3333-3333-333333333333'),
  row('F-OPEN', 2000.00, 500.00, 1500.00, 'موظف التحصيل')::text,
  'the receipt holds group, fee, paid, remaining and the approving staff member');
select lives_ok($$ select public.registrar_record_payment(
  (select id from public.enrollments where user_id = 'f6666666-6666-6666-6666-666666666666'), 2000, 'bank_transfer', current_date, 'TRX-9', null) $$,
  'a full payment is recorded');
select results_eq(
  $$ select status, approved_by_ar, receipt_status from public.registrar_list_payments(
       (select receipt_no from public.payment_receipts where trainee_id = 'f3333333-3333-3333-3333-333333333333')) $$,
  $$ values ('approved', 'موظف التحصيل', 'valid') $$,
  'the payment history is searchable by receipt number and names who approved it');
select is((select count(*)::int from public.registrar_list_payments('TRX-9')), 1, 'payments are searchable by reference');

-- ---------------------------------------------------------------- dashboard totals
select is((select row(d ->> 'total_enrollments', d ->> 'total_due', d ->> 'total_collected', d ->> 'total_remaining',
                      d ->> 'payments_full', d ->> 'payments_partial')::text
           from public.registrar_dashboard() d),
  row('2', '1500.00', '2500.00', '1500.00', '1', '1')::text,
  'amount due counts only what is still owed: the partial payer''s balance, nothing for the one paid in full');
select is((select d ->> 'total_fees' from public.registrar_dashboard() d), '4000.00',
  'the dashboard also gives the sum of all fees');
select ok((select (d ->> 'total_trainees')::int >= 2 and (d ->> 'new_trainees')::int >= 2 from public.registrar_dashboard() d),
  'the dashboard counts trainees and new trainees');
select is((select jsonb_array_length(d -> 'by_group') from public.registrar_dashboard() d), 2,
  'the dashboard lists enrollments by group');
select is((select (d -> 'by_course' -> 0 ->> 'enrollments')::int from public.registrar_dashboard() d), 2,
  'the dashboard lists enrollments by course');

-- ---------------------------------------------------------------- approved payments are final; corrections keep both records
select throws_ok($$ select public.correct_payment(
  (select id from public.payment_receipts where trainee_id = 'f3333333-3333-3333-3333-333333333333'),
  450, 'cash', current_date, null, null, 'خطأ في المبلغ') $$, '42501', null, 'the officer cannot correct a payment');
select pg_temp.reset_role();
select throws_ok($$ delete from public.payments where status = 'approved' $$, 'P0001', 'Approved payments cannot be deleted',
  'an approved payment cannot be deleted, even by the database owner');
select throws_ok($$ update public.payments set amount_lyd = 1 where status = 'approved' $$, 'P0001',
  'Approved payments cannot be changed', 'an approved payment amount cannot be edited');

select pg_temp.as_user('f1111111-1111-1111-1111-111111111111');
select throws_ok($$ select public.correct_payment(
  (select id from public.payment_receipts where trainee_id = 'f3333333-3333-3333-3333-333333333333'),
  450, 'cash', current_date, null, null, '') $$, 'P0001', 'A reason is required', 'a correction needs a reason');
select lives_ok($$ select public.correct_payment(
  (select id from public.payment_receipts where trainee_id = 'f3333333-3333-3333-3333-333333333333'),
  450, 'cash', current_date, null, null, 'المبلغ المستلم كان 450') $$, 'the admin corrects the payment with a reason');
select results_eq(
  $$ select status, amount_paid_lyd from public.payment_receipts
     where trainee_id = 'f3333333-3333-3333-3333-333333333333' order by receipt_no $$,
  $$ values ('voided', 500.00::numeric), ('valid', 450.00::numeric) $$,
  'the original receipt is kept, voided, and the corrected one is issued');
select is((select replaces_receipt_id from public.payment_receipts
           where trainee_id = 'f3333333-3333-3333-3333-333333333333' and status = 'valid'),
  (select id from public.payment_receipts where trainee_id = 'f3333333-3333-3333-3333-333333333333' and status = 'voided'),
  'the corrected receipt points to the receipt it replaces');
select is((select corrects_payment_id from public.payments p
           join public.payment_receipts r on r.payment_id = p.id
           where r.trainee_id = 'f3333333-3333-3333-3333-333333333333' and r.status = 'valid'),
  (select payment_id from public.payment_receipts where trainee_id = 'f3333333-3333-3333-3333-333333333333' and status = 'voided'),
  'the corrected payment points to the original payment');
select is((select balance_lyd from public.enrollment_balances where user_id = 'f3333333-3333-3333-3333-333333333333'),
  1550.00::numeric, 'the balance follows the corrected amount');
select ok((select count(*) >= 3 from public.audit_logs
           where entity in ('payments', 'payment_receipts') and actor_id = 'f1111111-1111-1111-1111-111111111111'),
  'the correction is in the audit log under the admin');

select * from finish();
rollback;
