-- Organizations portal (migration 0012).
begin;
select plan(28);

insert into auth.users (id, email, email_confirmed_at) values
  ('e1000000-0000-0000-0000-000000000001', 'o-admin@test.local', now()),
  ('e1000000-0000-0000-0000-000000000002', 'boss@bank.test', now()),
  ('e1000000-0000-0000-0000-000000000003', 'emp@bank.test', now()),
  ('e1000000-0000-0000-0000-000000000005', 'boss@gov.test', now()),
  ('e1000000-0000-0000-0000-000000000006', 'outsider@test.local', now());
-- Signed up with an employee's address but never confirmed it.
insert into auth.users (id, email) values ('e1000000-0000-0000-0000-000000000004', 'late@bank.test');
insert into public.user_roles (user_id, role_code) values ('e1000000-0000-0000-0000-000000000001', 'admin');

create function pg_temp.as_user(p uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', p, 'role', 'authenticated')::text, true);
end $$;
create function pg_temp.as_anon() returns void language plpgsql as $$
begin
  perform set_config('role', 'anon', true);
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
end $$;
grant execute on all functions in schema pg_temp to anon, authenticated;

-- ---------------------------------------------------------------- setup as admin
select pg_temp.as_user('e1000000-0000-0000-0000-000000000001');
insert into public.organizations (id, name_ar, name_en, type) values
  ('e2000000-0000-0000-0000-000000000001', 'مصرف', 'Bank', 'bank'),
  ('e2000000-0000-0000-0000-000000000002', 'وزارة', 'Ministry', 'government');
insert into public.organization_members (id, organization_id, employee_name, employee_email, is_manager) values
  ('e3000000-0000-0000-0000-000000000001', 'e2000000-0000-0000-0000-000000000001', 'Boss', '  BOSS@bank.test ', true),
  ('e3000000-0000-0000-0000-000000000002', 'e2000000-0000-0000-0000-000000000001', 'Employee', 'emp@bank.test', false),
  ('e3000000-0000-0000-0000-000000000003', 'e2000000-0000-0000-0000-000000000001', 'Late Joiner', 'late@bank.test', false),
  ('e3000000-0000-0000-0000-000000000004', 'e2000000-0000-0000-0000-000000000001', 'Not Registered', 'nobody@bank.test', false),
  ('e3000000-0000-0000-0000-000000000005', 'e2000000-0000-0000-0000-000000000002', 'Gov Boss', 'boss@gov.test', true),
  ('e3000000-0000-0000-0000-000000000006', 'e2000000-0000-0000-0000-000000000002', 'Gov Employee', 'staff@gov.test', false);

select is((select employee_email from public.organization_members where id = 'e3000000-0000-0000-0000-000000000001'),
  'boss@bank.test', 'employee emails are trimmed and lower-cased');
select is((select user_id from public.organization_members where id = 'e3000000-0000-0000-0000-000000000002'),
  'e1000000-0000-0000-0000-000000000003'::uuid, 'an employee links to the confirmed account with that email');
select is((select user_id from public.organization_members where id = 'e3000000-0000-0000-0000-000000000003'),
  null, 'an unconfirmed account is not linked');
select ok(exists (select 1 from public.user_roles where user_id = 'e1000000-0000-0000-0000-000000000002' and role_code = 'org_admin'),
  'a linked manager gets the organization manager role');
select throws_ok($$ insert into public.organization_members (organization_id, employee_name, employee_email)
  values ('e2000000-0000-0000-0000-000000000001', 'Dup', 'EMP@bank.test') $$,
  '23505', null, 'the same email cannot be added twice to one organization');

-- Confirming the email later links the row.
reset role;
update auth.users set email_confirmed_at = now() where id = 'e1000000-0000-0000-0000-000000000004';
select is((select user_id from public.organization_members where id = 'e3000000-0000-0000-0000-000000000003'),
  'e1000000-0000-0000-0000-000000000004'::uuid, 'confirming the email links the employee row');
select pg_temp.as_user('e1000000-0000-0000-0000-000000000001');

insert into public.programs (id, slug, title_ar, title_en, status) values
  ('e4000000-0000-0000-0000-000000000001', 'o-prog', 'برنامج', 'Program', 'published');
insert into public.courses (id, program_id, slug, title_ar, title_en, status) values
  ('e5000000-0000-0000-0000-000000000001', 'e4000000-0000-0000-0000-000000000001', 'o-course', 'دورة', 'Course', 'published');
insert into public.course_groups (id, course_id, code, capacity, status) values
  ('e6000000-0000-0000-0000-000000000001', 'e5000000-0000-0000-0000-000000000001', 'O-G1', 10, 'open');
select throws_ok($$ insert into public.enrollments (user_id, group_id, status, organization_id)
  values ('e1000000-0000-0000-0000-000000000006', 'e6000000-0000-0000-0000-000000000001', 'confirmed', 'e2000000-0000-0000-0000-000000000001') $$,
  'P0001', null, 'an organization cannot sponsor someone who is not its employee');
insert into public.enrollments (id, user_id, group_id, status, organization_id) values
  ('e7000000-0000-0000-0000-000000000001', 'e1000000-0000-0000-0000-000000000003', 'e6000000-0000-0000-0000-000000000001', 'confirmed', 'e2000000-0000-0000-0000-000000000001');
insert into public.enrollments (id, user_id, group_id, status) values
  ('e7000000-0000-0000-0000-000000000002', 'e1000000-0000-0000-0000-000000000004', 'e6000000-0000-0000-0000-000000000001', 'confirmed');
insert into public.payments (enrollment_id, amount_lyd, method) values
  ('e7000000-0000-0000-0000-000000000001', 100, 'cash');
select is((select count(*)::int from public.my_organizations()), 2, 'staff see every organization');

-- ---------------------------------------------------------------- visitor
select pg_temp.as_anon();
select throws_ok($$ select * from public.organizations $$, '42501', null, 'visitors cannot read organizations');
select throws_ok($$ select * from public.organization_members $$, '42501', null, 'visitors cannot read employees');
select throws_ok($$ select * from public.org_employee_progress('e2000000-0000-0000-0000-000000000001') $$,
  '42501', null, 'visitors cannot read organization progress');

-- ---------------------------------------------------------------- bank manager
select pg_temp.as_user('e1000000-0000-0000-0000-000000000002');
select is((select count(*)::int from public.my_organizations()), 1, 'a manager sees only their organization');
select is((select count(*)::int from public.organizations), 1, 'a manager reads only their organization row');
select is((select count(*)::int from public.organization_members), 4, 'a manager reads only their employees');
select throws_ok($$ select * from public.org_employee_progress('e2000000-0000-0000-0000-000000000002') $$,
  '42501', null, 'a manager cannot read another organization''s progress');
select is((select count(*)::int from public.org_employee_progress('e2000000-0000-0000-0000-000000000001')), 4,
  'progress lists every employee, with or without training');
select is((select count(*)::int from public.org_employee_progress('e2000000-0000-0000-0000-000000000001') where enrollment_id is not null), 1,
  'only training the organization sponsored is shown');
select is((select count(*)::int from public.org_employee_progress('e2000000-0000-0000-0000-000000000001') where not registered), 1,
  'employees without an account are listed as not registered');
select is((select count(*)::int from public.enrollments), 0, 'a manager cannot read enrollments directly');
select is((select count(*)::int from public.payments), 0, 'a manager cannot read payments');
select is((select count(*)::int from public.exam_attempts), 0, 'a manager cannot read exam attempts');
select throws_ok($$ insert into public.organization_members (organization_id, employee_name, employee_email)
  values ('e2000000-0000-0000-0000-000000000001', 'New', 'new@bank.test') $$,
  '42501', null, 'a manager cannot add employees');
update public.organization_members set is_manager = true where id = 'e3000000-0000-0000-0000-000000000002';
select is((select is_manager from public.organization_members where id = 'e3000000-0000-0000-0000-000000000002'), false,
  'a manager cannot promote employees');

-- ---------------------------------------------------------------- employee
select pg_temp.as_user('e1000000-0000-0000-0000-000000000003');
select is((select count(*)::int from public.organization_members), 1, 'an employee reads only their own membership');
select is((select count(*)::int from public.organizations), 0, 'an employee does not read the organization record');
select throws_ok($$ select * from public.org_employee_progress('e2000000-0000-0000-0000-000000000001') $$,
  '42501', null, 'an employee cannot read organization progress');

-- ---------------------------------------------------------------- inactive organization
select pg_temp.as_user('e1000000-0000-0000-0000-000000000001');
update public.organizations set status = 'inactive' where id = 'e2000000-0000-0000-0000-000000000002';
select pg_temp.as_user('e1000000-0000-0000-0000-000000000005');
select is((select count(*)::int from public.my_organizations()), 0, 'a manager loses access when the organization is inactive');
select pg_temp.as_user('e1000000-0000-0000-0000-000000000006');
select is((select count(*)::int from public.my_organizations()), 0, 'an outsider manages nothing');

select * from finish();
rollback;
