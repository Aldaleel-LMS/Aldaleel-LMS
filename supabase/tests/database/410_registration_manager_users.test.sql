-- The registration manager sees and registers trainees only, and cannot grant roles.
begin;
select plan(5);

insert into auth.users (id, email) values
  ('b1111111-4100-1111-1111-111111111111', 'rm-officer@test.local'),
  ('b2222222-4100-2222-2222-222222222222', 'rm-trainee@test.local'),
  ('b3333333-4100-3333-3333-333333333333', 'rm-admin@test.local');
insert into public.user_roles (user_id, role_code) values
  ('b1111111-4100-1111-1111-111111111111', 'registrar'),
  ('b3333333-4100-3333-3333-333333333333', 'admin');
insert into public.programs (id, slug, title_ar, title_en, status) values
  ('b3000000-4100-0000-0000-000000000001', 'rm-prog', 'برنامج', 'Program', 'published');
insert into public.courses (id, program_id, slug, title_ar, title_en, status) values
  ('b4000000-4100-0000-0000-000000000001', 'b3000000-4100-0000-0000-000000000001', 'rm-course', 'دورة', 'Course', 'published');
insert into public.course_pricing (course_id, amount_lyd, is_published) values
  ('b4000000-4100-0000-0000-000000000001', 100, true);

set local role authenticated;
set local request.jwt.claims = '{"sub":"b1111111-4100-1111-1111-111111111111","role":"authenticated"}';
select is((select count(*)::int from public.admin_list_users('rm-')), 1, 'only the trainee is listed');
select lives_ok($$select public.registration_enroll(array['b2222222-4100-2222-2222-222222222222']::uuid[], 'b4000000-4100-0000-0000-000000000001', null, date '2026-12-26')$$,
  'a trainee can be registered in a course');
select is(public.registration_enroll(array['b3333333-4100-3333-3333-333333333333']::uuid[],
  'b4000000-4100-0000-0000-000000000001', null, date '2026-12-26'), 0, 'a staff account is not added');
select throws_ok($$insert into public.user_roles (user_id, role_code) values ('b2222222-4100-2222-2222-222222222222', 'registrar')$$,
  '42501', null, 'the officer cannot grant a role');
reset role;
select is((select count(*)::int from public.enrollments where user_id = 'b2222222-4100-2222-2222-222222222222' and status = 'pending'), 1,
  'the registration waits for payment');

select * from finish();
rollback;
