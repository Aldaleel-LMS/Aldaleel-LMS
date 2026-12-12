-- Groups, enrollments, payments and notifications (migration 0005).
begin;
select plan(34);

insert into auth.users (id, email) values
  ('a1111111-1111-1111-1111-111111111111', 'e-admin@test.local'),
  ('a2222222-2222-2222-2222-222222222222', 'e-student@test.local'),
  ('a3333333-3333-3333-3333-333333333333', 'e-other@test.local'),
  ('a4444444-4444-4444-4444-444444444444', 'e-trainer@test.local'),
  ('a5555555-5555-5555-5555-555555555555', 'e-third@test.local');
insert into public.user_roles (user_id, role_code) values
  ('a1111111-1111-1111-1111-111111111111', 'admin'),
  ('a4444444-4444-4444-4444-444444444444', 'trainer');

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

-- ---------------------------------------------------------------- admin sets up a course and groups
select pg_temp.as_user('a1111111-1111-1111-1111-111111111111');
insert into public.programs (id, slug, title_ar, title_en, status) values
  ('b0000000-0000-0000-0000-000000000001', 'e-prog', 'برنامج', 'Program', 'published');
insert into public.courses (id, program_id, slug, title_ar, title_en, status) values
  ('c0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000001', 'e-course', 'دورة', 'Course', 'published');
insert into public.course_delivery_options (id, course_id, mode) values
  ('d0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001', 'in_person');
insert into public.course_pricing (course_id, delivery_option_id, amount_lyd, is_published) values
  ('c0000000-0000-0000-0000-000000000001', null, 1200, true),
  ('c0000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000001', 1000, true),
  ('c0000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000001', 500, false);
insert into public.course_groups (id, course_id, delivery_option_id, code, capacity, status) values
  ('f0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000001', 'G-OPEN', 2, 'open'),
  ('f0000000-0000-0000-0000-000000000002', 'c0000000-0000-0000-0000-000000000001', null, 'G-DRAFT', 5, 'draft'),
  ('f0000000-0000-0000-0000-000000000003', 'c0000000-0000-0000-0000-000000000001', null, 'G-ONE', 1, 'open');
insert into public.group_sessions (group_id, starts_at, ends_at, meeting_url) values
  ('f0000000-0000-0000-0000-000000000001', now() + interval '1 day', now() + interval '1 day 2 hours', 'https://meet.example.com/x');
insert into public.group_trainers (group_id, trainer_id) values
  ('f0000000-0000-0000-0000-000000000001', 'a4444444-4444-4444-4444-444444444444');

select is((select count(*)::int from public.audit_logs where entity = 'course_groups'), 3, 'group creation is audited');

-- ---------------------------------------------------------------- visitors
select pg_temp.as_anon();
select results_eq($$ select code from public.course_groups order by code $$, array['G-ONE', 'G-OPEN'],
  'anon sees open groups only, never drafts');
select is((select count(*)::int from public.group_sessions), 1, 'anon sees session dates of public groups');
select throws_ok($$ select meeting_url from public.group_sessions $$, '42501', null, 'anon cannot read meeting links');
select results_eq($$ select seats_left from public.group_seats_left(array['f0000000-0000-0000-0000-000000000001'::uuid]) $$,
  array[2], 'anon sees seats left');
select throws_ok($$ select public.enroll_in_group('f0000000-0000-0000-0000-000000000001') $$, '42501', null,
  'anon cannot enroll');
select throws_ok($$ select * from public.enrollments $$, '42501', null, 'anon has no access to enrollments');

-- ---------------------------------------------------------------- student enrolls
select pg_temp.as_user('a2222222-2222-2222-2222-222222222222');
select throws_ok($$ select public.enroll_in_group('f0000000-0000-0000-0000-000000000002') $$, 'P0001',
  'This group is not open for enrollment', 'cannot enroll in a draft group');
select lives_ok($$ select public.enroll_in_group('f0000000-0000-0000-0000-000000000001') $$, 'student enrolls in an open group');
select is((select amount_due_lyd from public.enrollments where user_id = 'a2222222-2222-2222-2222-222222222222'),
  1000.00::numeric, 'the published price for the group''s mode is copied, unpublished prices ignored');
select is((select status from public.enrollments where user_id = 'a2222222-2222-2222-2222-222222222222'),
  'pending', 'a new enrollment is pending');
select throws_ok($$ select public.enroll_in_group('f0000000-0000-0000-0000-000000000001') $$, 'P0001',
  'Already enrolled', 'cannot enroll twice');
select throws_ok($$ insert into public.enrollments (user_id, group_id, status)
  values ('a2222222-2222-2222-2222-222222222222', 'f0000000-0000-0000-0000-000000000003', 'confirmed') $$,
  '42501', null, 'student cannot insert an enrollment directly');
select is((select count(*)::int from public.notifications), 1, 'student is notified of the new enrollment');
select results_eq($$ select meeting_url from public.group_session_links('f0000000-0000-0000-0000-000000000001') $$,
  array[]::text[], 'a pending trainee gets no meeting link yet');

-- update attempts by the trainee change nothing
update public.enrollments set status = 'confirmed' where user_id = 'a2222222-2222-2222-2222-222222222222';
select is((select status from public.enrollments where user_id = 'a2222222-2222-2222-2222-222222222222'),
  'pending', 'student cannot confirm their own enrollment');

-- payment report
select throws_ok($$ insert into public.payments (enrollment_id, amount_lyd, method, status, recorded_by)
  select id, 1000, 'bank_transfer', 'approved', 'a2222222-2222-2222-2222-222222222222' from public.enrollments $$,
  '42501', null, 'student cannot record an approved payment');
select throws_ok($$ insert into public.payments (enrollment_id, amount_lyd, method, recorded_by)
  select id, 1000, 'cash', 'a2222222-2222-2222-2222-222222222222' from public.enrollments $$,
  '42501', null, 'student cannot record a cash payment');
select lives_ok($$ insert into public.payments (enrollment_id, amount_lyd, method, reference, recorded_by)
  select id, 1000, 'bank_transfer', 'TRX-1', 'a2222222-2222-2222-2222-222222222222' from public.enrollments $$,
  'student reports a bank transfer');
update public.payments set status = 'approved';
select is((select status from public.payments), 'pending', 'student cannot approve their own payment');

-- ---------------------------------------------------------------- other student
select pg_temp.as_user('a3333333-3333-3333-3333-333333333333');
select is((select count(*)::int from public.enrollments), 0, 'another student sees no one else''s enrollments');
select is((select count(*)::int from public.payments), 0, 'another student sees no one else''s payments');
select is((select count(*)::int from public.notifications), 0, 'another student sees no one else''s notifications');
select throws_ok($$ select * from public.admin_list_users() $$, '42501', null, 'a student cannot list users');
select lives_ok($$ select public.enroll_in_group('f0000000-0000-0000-0000-000000000001') $$, 'second student takes the last seat');

-- ---------------------------------------------------------------- capacity
select pg_temp.as_user('a5555555-5555-5555-5555-555555555555');
select throws_ok($$ select public.enroll_in_group('f0000000-0000-0000-0000-000000000001') $$, 'P0001',
  'This group is full', 'a full group refuses another enrollment');

-- ---------------------------------------------------------------- trainer
select pg_temp.as_user('a4444444-4444-4444-4444-444444444444');
select is((select count(*)::int from public.enrollments), 0, 'trainer reads enrollments only through the roster RPCs (no staff note or amount due)');
select is((select count(*)::int from public.payments), 0, 'trainer cannot see payments');

-- ---------------------------------------------------------------- staff review
select pg_temp.as_user('a1111111-1111-1111-1111-111111111111');
update public.payments set status = 'approved' where reference = 'TRX-1';
select is((select reviewed_by from public.payments where reference = 'TRX-1'),
  'a1111111-1111-1111-1111-111111111111'::uuid, 'approval records the reviewer');
select is((select status from public.enrollments where user_id = 'a2222222-2222-2222-2222-222222222222'),
  'confirmed', 'a payment covering the amount due confirms the enrollment');
select is((select count(*)::int from public.payments where status = 'approved'), 1, 'admin sees the approved payment');
select ok((select count(*) from public.admin_list_users('e-student')) = 1, 'admin finds a user by email');

-- cancelling frees the seat
update public.enrollments set status = 'cancelled' where user_id = 'a3333333-3333-3333-3333-333333333333';
select pg_temp.as_user('a5555555-5555-5555-5555-555555555555');
select lives_ok($$ select public.enroll_in_group('f0000000-0000-0000-0000-000000000001') $$, 'a cancelled seat can be taken');

-- confirmed trainee gets the link
select pg_temp.as_user('a2222222-2222-2222-2222-222222222222');
select results_eq($$ select meeting_url from public.group_session_links('f0000000-0000-0000-0000-000000000001') $$,
  array['https://meet.example.com/x'], 'a confirmed trainee gets the meeting link');

select * from finish();
rollback;
