-- Direct / cash payment and receipt verification (migration 20261214232216).
begin;
select plan(30);

insert into auth.users (id, email, raw_user_meta_data) values
  ('d1111111-1111-1111-1111-111111111111', 'd-admin@test.local', '{}'),
  ('d2222222-2222-2222-2222-222222222222', 'd-officer@test.local', '{"full_name_ar":"موظف التحصيل"}'),
  ('d3333333-3333-3333-3333-333333333333', 'd-full@test.local', '{"full_name_ar":"متدرب كلي"}'),
  ('d4444444-4444-4444-4444-444444444444', 'd-part@test.local', '{"full_name_ar":"متدرب جزئي"}'),
  ('d5555555-5555-5555-5555-555555555555', 'd-other@test.local', '{}');
insert into public.user_roles (user_id, role_code) values
  ('d1111111-1111-1111-1111-111111111111', 'admin'),
  ('d2222222-2222-2222-2222-222222222222', 'registrar');

create function pg_temp.as_user(p uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', p, 'role', 'authenticated')::text, true);
end $$;
create function pg_temp.as_visitor() returns void language plpgsql as $$
begin
  perform set_config('role', 'anon', true);
  perform set_config('request.jwt.claims', '', true);
end $$;
create function pg_temp.reset_role() returns void language plpgsql as $$
begin
  perform set_config('role', 'postgres', true);
  perform set_config('request.jwt.claims', '', true);
end $$;
grant execute on all functions in schema pg_temp to anon, authenticated;

select pg_temp.as_user('d1111111-1111-1111-1111-111111111111');
insert into public.programs (id, slug, title_ar, title_en, status) values
  ('d0000000-0000-0000-0000-000000000001', 'd-prog', 'برنامج', 'Program', 'published');
insert into public.courses (id, program_id, slug, title_ar, title_en, status) values
  ('d0000000-0000-0000-0000-0000000000c1', 'd0000000-0000-0000-0000-000000000001', 'd-course', 'دورة الدفع المباشر', 'Direct course', 'published');
update public.courses set first_payment_percent = 30 where id = 'd0000000-0000-0000-0000-0000000000c1';
insert into public.course_pricing (course_id, delivery_option_id, amount_lyd, is_published) values
  ('d0000000-0000-0000-0000-0000000000c1', null, 1000, true);
insert into public.course_groups (id, course_id, code, capacity, status) values
  ('d0000000-0000-0000-0000-0000000000f1', 'd0000000-0000-0000-0000-0000000000c1', 'D-OPEN', 10, 'open'),
  ('d0000000-0000-0000-0000-0000000000f2', 'd0000000-0000-0000-0000-0000000000c1', 'D-CLOSED', 10, 'closed');

-- ---------------------------------------------------------------- only payment staff
select pg_temp.as_user('d3333333-3333-3333-3333-333333333333');
select throws_ok($$ select public.registrar_direct_payment('d3333333-3333-3333-3333-333333333333',
  'd0000000-0000-0000-0000-0000000000f1', 'full', 1000, current_date) $$, '42501', null,
  'a trainee cannot record their own cash payment');

-- ---------------------------------------------------------------- refused payments leave no enrollment behind
select pg_temp.as_user('d2222222-2222-2222-2222-222222222222');
select throws_ok($$ select public.registrar_direct_payment('d3333333-3333-3333-3333-333333333333',
  'd0000000-0000-0000-0000-0000000000f1', 'full', 900, current_date) $$,
  'P0001', 'The full amount is the remaining balance', 'full payment must be the whole balance');
select throws_ok($$ select public.registrar_direct_payment('d3333333-3333-3333-3333-333333333333',
  'd0000000-0000-0000-0000-0000000000f1', 'partial', 1000, current_date) $$,
  'P0001', 'A partial payment is less than the balance', 'partial payment must be less than the balance');
select throws_ok($$ select public.registrar_direct_payment('d3333333-3333-3333-3333-333333333333',
  'd0000000-0000-0000-0000-0000000000f1', 'partial', 0, current_date) $$,
  'P0001', 'Invalid amount', 'zero is refused');
select throws_ok($$ select public.registrar_direct_payment('d3333333-3333-3333-3333-333333333333',
  'd0000000-0000-0000-0000-0000000000f2', 'full', 1000, current_date) $$,
  'P0001', 'This group is not open for enrollment', 'a closed group takes no new registration');
select is((select count(*)::int from public.enrollments where user_id = 'd3333333-3333-3333-3333-333333333333'), 0,
  'none of the refused payments registered the trainee');

-- ---------------------------------------------------------------- full payment registers and admits
select lives_ok($$ select public.registrar_direct_payment('d3333333-3333-3333-3333-333333333333',
  'd0000000-0000-0000-0000-0000000000f1', 'full', 1000, current_date) $$, 'a full cash payment is recorded');
select is((select status from public.enrollments where user_id = 'd3333333-3333-3333-3333-333333333333'),
  'confirmed', 'it registers and confirms the trainee');
select is((select row(method, amount_paid_lyd, balance_lyd)::text from public.payment_receipts
           where trainee_id = 'd3333333-3333-3333-3333-333333333333'),
  row('cash', 1000.00, 0.00)::text, 'the receipt shows cash paid in full');
select throws_ok($$ select public.registrar_direct_payment('d3333333-3333-3333-3333-333333333333',
  'd0000000-0000-0000-0000-0000000000f1', 'partial', 10, current_date) $$,
  'P0001', 'Nothing is left to pay', 'a paid enrollment takes no more money');

-- ---------------------------------------------------------------- partial payment admits at once
select lives_ok($$ select public.registrar_direct_payment('d4444444-4444-4444-4444-444444444444',
  'd0000000-0000-0000-0000-0000000000f1', 'partial', 300, current_date, null, 'دفعة أولى') $$,
  'a partial cash payment is recorded');
select is((select status from public.enrollments where user_id = 'd4444444-4444-4444-4444-444444444444'),
  'confirmed', 'a partial payment confirms the enrollment');
select is((select row(amount_paid_lyd, balance_lyd)::text from public.payment_receipts
           where trainee_id = 'd4444444-4444-4444-4444-444444444444'),
  row(300.00, 700.00)::text, 'the receipt shows the remaining balance');
select pg_temp.as_user('d4444444-4444-4444-4444-444444444444');
select ok(private.has_course_access('d0000000-0000-0000-0000-0000000000c1'), 'the partial payer can open the course');
select pg_temp.as_user('d5555555-5555-5555-5555-555555555555');
select ok(not private.has_course_access('d0000000-0000-0000-0000-0000000000c1'), 'someone who paid nothing cannot');

-- the rest, on the same registration
select pg_temp.as_user('d2222222-2222-2222-2222-222222222222');
select lives_ok($$ select public.registrar_direct_payment('d4444444-4444-4444-4444-444444444444',
  'd0000000-0000-0000-0000-0000000000f1', 'full', 700, current_date) $$, 'the remaining balance is paid later');
select is((select count(*)::int from public.enrollments where user_id = 'd4444444-4444-4444-4444-444444444444'), 1,
  'no second registration is created');

-- ---------------------------------------------------------------- verification link
select pg_temp.reset_role();
select is((select count(distinct verification_code)::int from public.payment_receipts
           where verification_code ~ '^[0-9a-f]{32}$'), 3, 'every receipt has its own code');
select set_config('test.code',
  (select verification_code from public.payment_receipts
    where trainee_id = 'd3333333-3333-3333-3333-333333333333'), true);
select throws_ok($$ update public.payment_receipts set verification_code = 'x' $$, 'P0001',
  'Issued receipts cannot be changed', 'the code cannot be changed');
select pg_temp.as_visitor();
select results_eq(
  $$ select trainee_name_ar, group_code, balance_lyd, status, admits
     from public.verify_receipt(upper(current_setting('test.code'))) $$,
  $$ values ('متدرب كلي', 'D-OPEN', 0.00::numeric, 'valid', true) $$,
  'a visitor holding the link sees that the receipt admits to the course');
select is_empty($$ select 1 from public.verify_receipt('00000000000000000000000000000000') $$, 'an unknown code finds nothing');
select is_empty($$ select 1 from public.verify_receipt('') $$, 'an empty code finds nothing');
select throws_ok($$ select 1 from public.payment_receipts $$, '42501', null, 'a visitor cannot list receipts');
select throws_ok($$ select public.registrar_direct_payment('d5555555-5555-5555-5555-555555555555',
  'd0000000-0000-0000-0000-0000000000f1', 'full', 1000, current_date) $$, '42501', null,
  'a visitor cannot record a payment');

-- a voided receipt no longer admits
select pg_temp.as_user('d1111111-1111-1111-1111-111111111111');
select lives_ok($$ select public.void_receipt(
  (select id from public.payment_receipts where trainee_id = 'd3333333-3333-3333-3333-333333333333'), 'entered by mistake') $$,
  'an admin voids the receipt');
select results_eq(
  $$ select status, admits from public.verify_receipt(current_setting('test.code')) $$,
  $$ values ('voided', false) $$, 'the link now says voided and no longer admits');

-- ---------------------------------------------------------------- payment methods
select pg_temp.as_user('d2222222-2222-2222-2222-222222222222');
select pg_temp.reset_role();
update public.courses set first_payment_percent = 10 where id = 'd0000000-0000-0000-0000-0000000000c1';
select pg_temp.as_user('d2222222-2222-2222-2222-222222222222');
select lives_ok($$ select public.registrar_direct_payment('d5555555-5555-5555-5555-555555555555',
  'd0000000-0000-0000-0000-0000000000f1', 'partial', 100, current_date, 'CHQ-1', null, 'cheque') $$,
  'a bank cheque is accepted');
select throws_ok($$ select public.registrar_record_payment(
  (select id from public.enrollments where user_id = 'd5555555-5555-5555-5555-555555555555'), 100, 'card', current_date) $$,
  'P0001', 'The second payment is the whole balance', 'there is no third payment');
select lives_ok($$ select public.registrar_record_payment(
  (select id from public.enrollments where user_id = 'd5555555-5555-5555-5555-555555555555'), 900, 'card', current_date) $$,
  'the balance is paid by bank card');
select throws_ok($$ select public.registrar_record_payment(
  (select id from public.enrollments where user_id = 'd5555555-5555-5555-5555-555555555555'), 100, 'online', current_date) $$,
  '22023', 'Invalid method', 'the officer cannot record an online payment by hand');

select * from finish();
rollback;
