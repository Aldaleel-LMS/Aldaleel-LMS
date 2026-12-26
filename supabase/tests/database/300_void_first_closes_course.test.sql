-- Voiding the first installment's receipt closes the course; a later installment's only reopens that installment.
begin;
select plan(7);
-- These flows were written for one officer doing both jobs: give both here.
insert into public.role_permissions (role_code, permission_code) values ('registrar', 'payments.record');

insert into auth.users (id, email, raw_user_meta_data) values
  ('f6000000-0000-0000-0000-000000000001', 'v-officer@test.local', '{"full_name_ar":"موظف"}'),
  ('f6000000-0000-0000-0000-000000000002', 'v-admin@test.local', '{"full_name_ar":"مدير"}'),
  ('f6000000-0000-0000-0000-000000000003', 'v-trainee1@test.local', '{"full_name_ar":"متدرب أول"}'),
  ('f6000000-0000-0000-0000-000000000004', 'v-trainee2@test.local', '{"full_name_ar":"متدرب ثان"}');
insert into public.user_roles (user_id, role_code) values
  ('f6000000-0000-0000-0000-000000000001', 'registrar'),
  ('f6000000-0000-0000-0000-000000000002', 'admin');

insert into public.programs (id, slug, title_ar, title_en, status) values
  ('f7000000-0000-0000-0000-000000000001', 'v-prog', 'برنامج', 'Program', 'published');
insert into public.courses (id, program_id, slug, title_ar, title_en, status) values
  ('f8000000-0000-0000-0000-0000000000c1', 'f7000000-0000-0000-0000-000000000001', 'v-course', 'دورة', 'Course', 'published');
insert into public.course_groups (id, course_id, code, capacity, status) values
  ('f9000000-0000-0000-0000-0000000000f1', 'f8000000-0000-0000-0000-0000000000c1', 'V-G1', 10, 'open');
insert into public.enrollments (id, user_id, group_id, status, amount_due_lyd) values
  ('fa000000-0000-0000-0000-000000000001', 'f6000000-0000-0000-0000-000000000003', 'f9000000-0000-0000-0000-0000000000f1', 'confirmed', 1000),
  ('fa000000-0000-0000-0000-000000000002', 'f6000000-0000-0000-0000-000000000004', 'f9000000-0000-0000-0000-0000000000f1', 'confirmed', 500);

create function pg_temp.as_user(p uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', p, 'role', 'authenticated')::text, true);
end $$;
grant execute on all functions in schema pg_temp to authenticated;

select pg_temp.as_user('f6000000-0000-0000-0000-000000000001');
select lives_ok($$ select public.registrar_set_installment_plan('fa000000-0000-0000-0000-000000000001',
  array[400, 600], array[current_date, current_date + 30]) $$, 'a two-installment plan is set');
select lives_ok($$ select public.registrar_record_payment('fa000000-0000-0000-0000-000000000001', 400, 'cash', current_date, null, null) $$, 'first installment paid');
select lives_ok($$ select public.registrar_record_payment('fa000000-0000-0000-0000-000000000001', 600, 'cash', current_date, null, null) $$, 'second installment paid');

select pg_temp.as_user('f6000000-0000-0000-0000-000000000002');
select lives_ok($$ select public.void_receipt(
  (select id from public.payment_receipts where enrollment_id = 'fa000000-0000-0000-0000-000000000001' and amount_paid_lyd = 600), 'entered by mistake') $$,
  'the later installment receipt is voided');
select is((select status from public.enrollments where id = 'fa000000-0000-0000-0000-000000000001'), 'confirmed',
  'voiding a later installment keeps the course open');
select lives_ok($$ select public.void_receipt(
  (select id from public.payment_receipts where enrollment_id = 'fa000000-0000-0000-0000-000000000001' and amount_paid_lyd = 400), 'entered by mistake') $$,
  'the first installment receipt is voided');
select is((select status from public.enrollments where id = 'fa000000-0000-0000-0000-000000000001'), 'pending',
  'voiding the first installment closes the course');

select * from finish();
rollback;
