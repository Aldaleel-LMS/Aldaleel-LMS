-- Trainer portal: attendance, group materials and trainer read models (migration 0010).
begin;
select plan(30);

insert into auth.users (id, email) values
  ('a1000000-0000-0000-0000-000000000001', 't-admin@test.local'),
  ('a1000000-0000-0000-0000-000000000002', 't-trainer@test.local'),
  ('a1000000-0000-0000-0000-000000000003', 't-other-trainer@test.local'),
  ('a1000000-0000-0000-0000-000000000004', 't-student@test.local'),
  ('a1000000-0000-0000-0000-000000000005', 't-pending@test.local'),
  ('a1000000-0000-0000-0000-000000000006', 't-student2@test.local');
insert into public.user_roles (user_id, role_code) values
  ('a1000000-0000-0000-0000-000000000001', 'admin'),
  ('a1000000-0000-0000-0000-000000000002', 'trainer'),
  ('a1000000-0000-0000-0000-000000000003', 'trainer');
update public.profiles set full_name_en = 'Student One' where id = 'a1000000-0000-0000-0000-000000000004';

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
select pg_temp.as_user('a1000000-0000-0000-0000-000000000001');
insert into public.programs (id, slug, title_ar, title_en, status) values
  ('a2000000-0000-0000-0000-000000000001', 't-prog', 'برنامج', 'Program', 'published');
insert into public.courses (id, program_id, slug, title_ar, title_en, status) values
  ('a3000000-0000-0000-0000-000000000001', 'a2000000-0000-0000-0000-000000000001', 't-course', 'دورة', 'Course', 'published');
insert into public.course_groups (id, course_id, code, capacity, status) values
  ('a4000000-0000-0000-0000-000000000001', 'a3000000-0000-0000-0000-000000000001', 'T-G1', 10, 'open'),
  ('a4000000-0000-0000-0000-000000000002', 'a3000000-0000-0000-0000-000000000001', 'T-G2', 10, 'open');
insert into public.enrollments (id, user_id, group_id, status) values
  ('a5000000-0000-0000-0000-000000000001', 'a1000000-0000-0000-0000-000000000004', 'a4000000-0000-0000-0000-000000000001', 'confirmed'),
  ('a5000000-0000-0000-0000-000000000002', 'a1000000-0000-0000-0000-000000000005', 'a4000000-0000-0000-0000-000000000001', 'pending'),
  ('a5000000-0000-0000-0000-000000000003', 'a1000000-0000-0000-0000-000000000006', 'a4000000-0000-0000-0000-000000000002', 'confirmed');
insert into public.group_trainers (group_id, trainer_id) values
  ('a4000000-0000-0000-0000-000000000001', 'a1000000-0000-0000-0000-000000000002'),
  ('a4000000-0000-0000-0000-000000000002', 'a1000000-0000-0000-0000-000000000003');
insert into public.group_sessions (id, group_id, starts_at, ends_at) values
  ('a6000000-0000-0000-0000-000000000001', 'a4000000-0000-0000-0000-000000000001', now() - interval '3 hours', now() - interval '1 hour'),
  ('a6000000-0000-0000-0000-000000000002', 'a4000000-0000-0000-0000-000000000001', now() + interval '2 days', now() + interval '2 days 2 hours'),
  ('a6000000-0000-0000-0000-000000000003', 'a4000000-0000-0000-0000-000000000002', now() - interval '3 hours', now() - interval '1 hour');
insert into public.group_materials (id, group_id, title_ar, title_en, url, is_visible) values
  ('a7000000-0000-0000-0000-000000000002', 'a4000000-0000-0000-0000-000000000002', 'مادة', 'Other group', 'https://example.org/b', true);

-- ---------------------------------------------------------------- visitor
select pg_temp.as_anon();
select throws_ok($$ select * from public.attendance $$, '42501', null, 'visitors cannot read attendance');
select throws_ok($$ select * from public.group_materials $$, '42501', null, 'visitors cannot read materials');
select throws_ok($$ select * from public.trainer_groups() $$, '42501', null, 'visitors cannot call trainer_groups');

-- ---------------------------------------------------------------- trainer of group 1
select pg_temp.as_user('a1000000-0000-0000-0000-000000000002');
select is((select count(*)::int from public.trainer_groups()), 1, 'a trainer sees only their assigned group');
select is((select count(*)::int from public.trainer_groups(true)), 1, 'p_all is ignored without groups.manage');
select is((select active_trainees from public.trainer_groups()), 1, 'pending trainees are not counted');
select is((select count(*)::int from public.trainer_group_roster('a4000000-0000-0000-0000-000000000001')), 1,
  'the roster lists active trainees only');
select is((select full_name_en from public.trainer_group_roster('a4000000-0000-0000-0000-000000000001')), 'Student One',
  'the roster carries trainee names');
select throws_ok($$ select * from public.trainer_group_roster('a4000000-0000-0000-0000-000000000002') $$,
  '42501', null, 'a trainer cannot read the roster of a group they do not teach');
select throws_ok($$ select * from public.trainer_group_exam_results('a4000000-0000-0000-0000-000000000002') $$,
  '42501', null, 'a trainer cannot read exam results of a group they do not teach');
select is((select count(*)::int from public.enrollments where group_id = 'a4000000-0000-0000-0000-000000000002'), 0,
  'a trainer cannot see enrollments of another group');

select lives_ok($$ insert into public.attendance (session_id, enrollment_id, status, recorded_by)
  values ('a6000000-0000-0000-0000-000000000001', 'a5000000-0000-0000-0000-000000000001', 'present',
          'a1000000-0000-0000-0000-000000000001') $$, 'a trainer records attendance for their session');
select is((select recorded_by from public.attendance where enrollment_id = 'a5000000-0000-0000-0000-000000000001'),
  'a1000000-0000-0000-0000-000000000002'::uuid, 'the recorder is stamped by the database');
select lives_ok($$ update public.attendance set status = 'late', note = 'traffic'
  where enrollment_id = 'a5000000-0000-0000-0000-000000000001' $$, 'a trainer corrects a record');
select is((select status from public.attendance where enrollment_id = 'a5000000-0000-0000-0000-000000000001'), 'late',
  'the correction is saved');
select throws_ok($$ insert into public.attendance (session_id, enrollment_id, status)
  values ('a6000000-0000-0000-0000-000000000001', 'a5000000-0000-0000-0000-000000000002', 'present') $$,
  'P0001', null, 'a pending enrollment cannot get attendance');
select throws_ok($$ insert into public.attendance (session_id, enrollment_id, status)
  values ('a6000000-0000-0000-0000-000000000002', 'a5000000-0000-0000-0000-000000000001', 'present') $$,
  'P0001', null, 'attendance for a future session is refused');
select throws_ok($$ insert into public.attendance (session_id, enrollment_id, status)
  values ('a6000000-0000-0000-0000-000000000003', 'a5000000-0000-0000-0000-000000000003', 'present') $$,
  '42501', null, 'a trainer cannot record attendance for another group');
delete from public.attendance where enrollment_id = 'a5000000-0000-0000-0000-000000000001';
select is((select count(*)::int from public.attendance), 1, 'a trainer cannot delete attendance');

select lives_ok($$ insert into public.group_materials (id, group_id, title_ar, title_en, url, created_by)
  values ('a7000000-0000-0000-0000-000000000001', 'a4000000-0000-0000-0000-000000000001', 'شرائح', 'Slides',
          'https://example.org/a', 'a1000000-0000-0000-0000-000000000001') $$, 'a trainer adds a material to their group');
select is((select created_by from public.group_materials where id = 'a7000000-0000-0000-0000-000000000001'),
  'a1000000-0000-0000-0000-000000000002'::uuid, 'the material author is stamped');
select throws_ok($$ insert into public.group_materials (group_id, title_ar, title_en, url)
  values ('a4000000-0000-0000-0000-000000000002', 'x', 'x', 'https://example.org/x') $$,
  '42501', null, 'a trainer cannot add material to another group');
select is((select count(*)::int from public.group_materials), 1, 'a trainer sees only their group''s materials');

-- Trainers cannot change enrollment status or grades.
update public.enrollments set status = 'completed' where id = 'a5000000-0000-0000-0000-000000000001';
select pg_temp.as_user('a1000000-0000-0000-0000-000000000001');
select is((select status from public.enrollments where id = 'a5000000-0000-0000-0000-000000000001'), 'confirmed',
  'a trainer cannot change an enrollment status');
select pg_temp.as_user('a1000000-0000-0000-0000-000000000002');
select throws_ok($$ insert into public.exam_attempts (exam_id, user_id, attempt_no) values (gen_random_uuid(), gen_random_uuid(), 1) $$,
  '42501', null, 'a trainer cannot write exam attempts');

-- ---------------------------------------------------------------- trainee
select pg_temp.as_user('a1000000-0000-0000-0000-000000000004');
select is((select count(*)::int from public.attendance), 1, 'a trainee reads their own attendance');
select is((select count(*)::int from public.group_materials), 1, 'a trainee reads visible materials of their group');
select throws_ok($$ select * from public.trainer_groups() $$, '42501', null, 'a trainee cannot call trainer_groups');
select throws_ok($$ insert into public.attendance (session_id, enrollment_id, status)
  values ('a6000000-0000-0000-0000-000000000001', 'a5000000-0000-0000-0000-000000000001', 'present') $$,
  '42501', null, 'a trainee cannot record attendance');

-- ---------------------------------------------------------------- staff
select pg_temp.as_user('a1000000-0000-0000-0000-000000000001');
select is((select count(*)::int from public.trainer_groups(true)), 2, 'staff with groups.manage can list every group');

select * from finish();
rollback;
