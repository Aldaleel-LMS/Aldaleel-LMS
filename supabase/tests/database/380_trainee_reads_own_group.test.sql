-- A trainee sees the draft group they are registered in; someone else does not.
begin;
select plan(3);

insert into auth.users (id, email) values
  ('b1111111-3800-1111-1111-111111111111', 'rg-in@test.local'),
  ('b2222222-3800-2222-2222-222222222222', 'rg-out@test.local');
insert into public.programs (id, slug, title_ar, title_en, status) values
  ('b3000000-3800-0000-0000-000000000001', 'rg-prog', 'برنامج', 'Program', 'published');
insert into public.courses (id, program_id, slug, title_ar, title_en, status) values
  ('b4000000-3800-0000-0000-000000000001', 'b3000000-3800-0000-0000-000000000001', 'rg-course', 'دورة', 'Course', 'published');
insert into public.course_groups (id, course_id, code, capacity, status) values
  ('b5000000-3800-0000-0000-000000000001', 'b4000000-3800-0000-0000-000000000001', 'RG-1', 5, 'draft');
insert into public.enrollments (id, user_id, group_id, status) values
  ('b6000000-3800-0000-0000-000000000001', 'b1111111-3800-1111-1111-111111111111', 'b5000000-3800-0000-0000-000000000001', 'confirmed');

set local role authenticated;
set local request.jwt.claims = '{"sub":"b1111111-3800-1111-1111-111111111111","role":"authenticated"}';
select is((select count(*)::int from public.course_groups where id = 'b5000000-3800-0000-0000-000000000001'), 1,
  'the registered trainee sees the draft group');

set local request.jwt.claims = '{"sub":"b2222222-3800-2222-2222-222222222222","role":"authenticated"}';
select is((select count(*)::int from public.course_groups where id = 'b5000000-3800-0000-0000-000000000001'), 0,
  'someone else does not');

reset role;
update public.enrollments set status = 'cancelled' where id = 'b6000000-3800-0000-0000-000000000001';
set local role authenticated;
set local request.jwt.claims = '{"sub":"b1111111-3800-1111-1111-111111111111","role":"authenticated"}';
select is((select count(*)::int from public.course_groups where id = 'b5000000-3800-0000-0000-000000000001'), 0,
  'a cancelled registration does not');

select * from finish();
rollback;
