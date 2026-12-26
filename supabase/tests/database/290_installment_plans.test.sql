-- Optional installment plans (migration 20261222235114).
begin;
select plan(14);
-- These flows were written for one officer doing both jobs: give both here.
insert into public.role_permissions (role_code, permission_code) values ('registrar', 'payments.record');

insert into auth.users (id, email, raw_user_meta_data) values
  ('f1000000-0000-0000-0000-000000000001', 'i-officer@test.local', '{"full_name_ar":"موظف"}'),
  ('f1000000-0000-0000-0000-000000000002', 'i-trainee@test.local', '{"full_name_ar":"متدرب أول"}'),
  ('f1000000-0000-0000-0000-000000000003', 'i-other@test.local', '{"full_name_ar":"متدرب ثان"}');
insert into public.user_roles (user_id, role_code) values
  ('f1000000-0000-0000-0000-000000000001', 'registrar');

insert into public.programs (id, slug, title_ar, title_en, status) values
  ('f2000000-0000-0000-0000-000000000001', 'i-prog', 'برنامج', 'Program', 'published');
insert into public.courses (id, program_id, slug, title_ar, title_en, status) values
  ('f3000000-0000-0000-0000-0000000000c1', 'f2000000-0000-0000-0000-000000000001', 'i-course', 'دورة الأقساط', 'Installments', 'published');
insert into public.course_groups (id, course_id, code, capacity, status) values
  ('f4000000-0000-0000-0000-0000000000f1', 'f3000000-0000-0000-0000-0000000000c1', 'I-G1', 10, 'open');
insert into public.enrollments (id, user_id, group_id, status, amount_due_lyd) values
  ('f5000000-0000-0000-0000-000000000001', 'f1000000-0000-0000-0000-000000000002', 'f4000000-0000-0000-0000-0000000000f1', 'confirmed', 1000),
  ('f5000000-0000-0000-0000-000000000002', 'f1000000-0000-0000-0000-000000000003', 'f4000000-0000-0000-0000-0000000000f1', 'confirmed', 500);

create function pg_temp.as_user(p uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', p, 'role', 'authenticated')::text, true);
end $$;
grant execute on all functions in schema pg_temp to authenticated;

select pg_temp.as_user('f1000000-0000-0000-0000-000000000001');
select throws_ok($$ select public.registrar_set_installment_plan('f5000000-0000-0000-0000-000000000001',
  array[400, 500], array[current_date - 10, current_date + 10]) $$,
  'P0001', 'The installments must add up to the fee', 'a plan that does not add up to the fee is refused');
select lives_ok($$ select public.registrar_set_installment_plan('f5000000-0000-0000-0000-000000000001',
  array[400, 600], array[current_date - 10, current_date + 10]) $$, 'the officer sets a two-installment plan');
select is((select count(*)::int from public.installments where enrollment_id = 'f5000000-0000-0000-0000-000000000001'),
  2, 'both installments are stored');
select is((select string_agg(status, ',' order by seq) from public.installment_status
  where enrollment_id = 'f5000000-0000-0000-0000-000000000001'), 'overdue,upcoming',
  'an unpaid installment past its due date is overdue');
select is((select count(*)::int from public.overdue_installments), 1, 'the arrears list shows it');

select lives_ok($$ select public.registrar_record_payment('f5000000-0000-0000-0000-000000000001', 400, 'cash', current_date, null, null) $$,
  'the first installment is paid');
select is((select string_agg(status, ',' order by seq) from public.installment_status
  where enrollment_id = 'f5000000-0000-0000-0000-000000000001'), 'paid,upcoming',
  'a payment settles the first installment first');
select is((select count(*)::int from public.overdue_installments), 0, 'the arrears list is empty again');
select throws_ok($$ select public.registrar_set_installment_plan('f5000000-0000-0000-0000-000000000001',
  array[500, 500], array[current_date, current_date + 30]) $$,
  'P0001', 'The plan cannot change after a payment was approved', 'the plan is locked after a payment');
select throws_ok($$ insert into public.installments (enrollment_id, seq, amount_lyd, due_on)
  values ('f5000000-0000-0000-0000-000000000002', 1, 500, current_date) $$,
  '42501', null, 'staff cannot write installments directly');

select pg_temp.as_user('f1000000-0000-0000-0000-000000000002');
select is((select count(*)::int from public.installments), 2, 'a trainee reads their own plan');
select throws_ok($$ select public.registrar_set_installment_plan('f5000000-0000-0000-0000-000000000002',
  array[500], array[current_date]) $$, '42501', null, 'a trainee cannot set a plan');
select pg_temp.as_user('f1000000-0000-0000-0000-000000000003');
select is((select count(*)::int from public.installments), 0, 'another trainee cannot see that plan');
select is((select count(*)::int from public.installment_status), 0, 'nor its status');

select * from finish();
rollback;
