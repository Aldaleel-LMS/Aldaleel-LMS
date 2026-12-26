-- Permission gaps from the 2026-12-11 audit (migration 20261212030000).
begin;
select plan(24);

insert into auth.users (id, email) values
  ('b1000000-0000-0000-0000-000000000001', 'g-admin@test.local'),
  ('b1000000-0000-0000-0000-000000000002', 'g-trainer-a@test.local'),
  ('b1000000-0000-0000-0000-000000000003', 'g-trainer-b@test.local'),
  ('b1000000-0000-0000-0000-000000000004', 'g-student-a@test.local'),
  ('b1000000-0000-0000-0000-000000000005', 'g-student-b@test.local'),
  ('b1000000-0000-0000-0000-000000000006', 'g-former-trainer@test.local'),
  ('b1000000-0000-0000-0000-000000000007', 'g-registrar@test.local');
insert into public.user_roles (user_id, role_code) values
  ('b1000000-0000-0000-0000-000000000001', 'admin'),
  ('b1000000-0000-0000-0000-000000000002', 'trainer'),
  ('b1000000-0000-0000-0000-000000000003', 'trainer'),
  ('b1000000-0000-0000-0000-000000000007', 'registrar');
-- b...06 keeps a group_trainers row but no longer holds the trainer role.

insert into public.programs (id, slug, title_ar, title_en, status) values
  ('b2000000-0000-0000-0000-000000000001', 'g-prog', 'برنامج', 'Program', 'published');
insert into public.courses (id, program_id, slug, title_ar, title_en, status) values
  ('b3000000-0000-0000-0000-000000000001', 'b2000000-0000-0000-0000-000000000001', 'g-course', 'دورة', 'Course', 'published');
insert into public.course_groups (id, course_id, code, capacity, status) values
  ('b4000000-0000-0000-0000-000000000001', 'b3000000-0000-0000-0000-000000000001', 'G-1', 10, 'open'),
  ('b4000000-0000-0000-0000-000000000002', 'b3000000-0000-0000-0000-000000000001', 'G-2', 10, 'open');
insert into public.enrollments (id, user_id, group_id, status, amount_due_lyd, staff_note) values
  ('b5000000-0000-0000-0000-000000000001', 'b1000000-0000-0000-0000-000000000004', 'b4000000-0000-0000-0000-000000000001', 'confirmed', 1500, 'staff only'),
  ('b5000000-0000-0000-0000-000000000002', 'b1000000-0000-0000-0000-000000000005', 'b4000000-0000-0000-0000-000000000002', 'confirmed', 1500, 'staff only');
insert into public.group_trainers (group_id, trainer_id) values
  ('b4000000-0000-0000-0000-000000000001', 'b1000000-0000-0000-0000-000000000002'),
  ('b4000000-0000-0000-0000-000000000002', 'b1000000-0000-0000-0000-000000000003'),
  ('b4000000-0000-0000-0000-000000000001', 'b1000000-0000-0000-0000-000000000006');
-- A course-wide exam (no group) with one attempt from each group's trainee.
insert into public.exams (id, course_id, group_id, title_ar, title_en, status) values
  ('b6000000-0000-0000-0000-000000000001', 'b3000000-0000-0000-0000-000000000001', null, 'اختبار', 'Exam', 'published');
insert into public.exam_attempts (id, exam_id, user_id, attempt_no, status, score, submitted_at) values
  ('b7000000-0000-0000-0000-000000000001', 'b6000000-0000-0000-0000-000000000001', 'b1000000-0000-0000-0000-000000000004', 1, 'submitted', 80, now()),
  ('b7000000-0000-0000-0000-000000000002', 'b6000000-0000-0000-0000-000000000001', 'b1000000-0000-0000-0000-000000000005', 1, 'submitted', 60, now());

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

-- ---------------------------------------------------------------- 1. trainer and enrollments
select pg_temp.as_user('b1000000-0000-0000-0000-000000000002');
select is((select count(*)::int from public.enrollments), 0,
  'a trainer reads no enrollments rows directly (no staff note or amount due)');
select is((select count(*)::int from public.enrollment_balances), 0,
  'a trainer reads no enrollment balances');
select is((select count(*)::int from public.trainer_group_roster('b4000000-0000-0000-0000-000000000001')), 1,
  'the trainer roster still lists the group''s trainee');
select is((select count(*)::int from public.trainer_group_exam_results('b4000000-0000-0000-0000-000000000001')), 1,
  'trainer exam results still work');
select is((select count(*)::int from public.trainer_groups()), 1, 'trainer_groups still works');

select pg_temp.as_user('b1000000-0000-0000-0000-000000000004');
select is((select amount_due_lyd from public.enrollments), 1500.00::numeric(12, 2),
  'a trainee still reads their own amount due');

select pg_temp.as_user('b1000000-0000-0000-0000-000000000001');
select is((select count(*)::int from public.enrollments where staff_note is not null), 2,
  'admins still read staff notes');

select pg_temp.as_user('b1000000-0000-0000-0000-000000000007');
select is((select count(*)::int from public.enrollments where group_id in
  ('b4000000-0000-0000-0000-000000000001', 'b4000000-0000-0000-0000-000000000002')), 2,
  'the registrar still reads enrollments');

-- ---------------------------------------------------------------- 2. course-wide exam attempts
select pg_temp.as_user('b1000000-0000-0000-0000-000000000002');
select is((select count(*)::int from public.exam_attempts), 1,
  'trainer A sees only the attempt of their own group''s trainee');
select is((select user_id from public.exam_attempts), 'b1000000-0000-0000-0000-000000000004'::uuid,
  'and it is their trainee''s attempt');
select ok(not private.teaches_attempt('b7000000-0000-0000-0000-000000000002'),
  'trainer A cannot open the other group''s attempt questions or responses');
select ok(private.teaches_attempt('b7000000-0000-0000-0000-000000000001'),
  'trainer A can open their trainee''s attempt');
select ok(private.teaches_exam('b6000000-0000-0000-0000-000000000001'),
  'trainer A still sees the course-wide exam itself');

select pg_temp.as_user('b1000000-0000-0000-0000-000000000003');
select is((select user_id from public.exam_attempts), 'b1000000-0000-0000-0000-000000000005'::uuid,
  'trainer B sees only their own trainee''s attempt');

select pg_temp.as_user('b1000000-0000-0000-0000-000000000001');
select is((select count(*)::int from public.exam_attempts
           where exam_id = 'b6000000-0000-0000-0000-000000000001'), 2, 'admins see every attempt');

-- ---------------------------------------------------------------- 3. groups.teach required
select pg_temp.as_user('b1000000-0000-0000-0000-000000000006');
select ok(not private.teaches_exam('b6000000-0000-0000-0000-000000000001'),
  'a former trainer still in group_trainers no longer sees the exam');
select ok(not private.has_course_access('b3000000-0000-0000-0000-000000000001'),
  'a former trainer no longer has course content access');
select is((select count(*)::int from public.exam_attempts), 0, 'a former trainer sees no attempts');

select pg_temp.as_user('b1000000-0000-0000-0000-000000000002');
select ok(private.has_course_access('b3000000-0000-0000-0000-000000000001'),
  'a current trainer keeps course content access');

-- ---------------------------------------------------------------- 4. course_groups columns
reset role;
select ok(not has_table_privilege('anon', 'public.course_groups', 'select'),
  'visitors no longer hold a table-wide select on course_groups');
select ok(has_column_privilege('anon', 'public.course_groups', 'code', 'select'),
  'visitors still read the public group columns');
select ok(not exists (
    select 1 from information_schema.columns c
    where c.table_schema = 'public' and c.table_name = 'course_groups'
      and c.column_name in ('organization_name', 'organization_type', 'organization_email')
      and (has_column_privilege('anon', 'public.course_groups', c.column_name, 'select')
           or has_column_privilege('authenticated', 'public.course_groups', c.column_name, 'select'))),
  'organization contact columns (where present) are not selectable');

-- ---------------------------------------------------------------- 5. admin_list_users
insert into public.role_permissions (role_code, permission_code) values ('registrar', 'payments.review');
-- Without its own registration permission, which does open the list of trainees.
delete from public.role_permissions where role_code = 'registrar' and permission_code = 'registrations.manage';
select pg_temp.as_user('b1000000-0000-0000-0000-000000000007');
select throws_ok($$ select * from public.admin_list_users() $$, '42501', null,
  'payments.review alone no longer opens the user list');
select pg_temp.as_user('b1000000-0000-0000-0000-000000000001');
select lives_ok($$ select * from public.admin_list_users() $$, 'admins still list users');

select * from finish();
rollback;
