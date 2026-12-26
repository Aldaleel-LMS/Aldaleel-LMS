-- A registration runs six months from the day it becomes active, then the course closes.
begin;
select plan(5);

insert into auth.users (id, email) values ('c1111111-4300-1111-1111-111111111111', 'sp@test.local');
insert into public.programs (id, slug, title_ar, title_en, status) values
  ('c3000000-4300-0000-0000-000000000001', 'sp-prog', 'برنامج', 'Program', 'published');
insert into public.courses (id, program_id, slug, title_ar, title_en, status) values
  ('c4000000-4300-0000-0000-000000000001', 'c3000000-4300-0000-0000-000000000001', 'sp-course', 'دورة', 'Course', 'published');
insert into public.course_groups (id, course_id, code, capacity, status) values
  ('c5000000-4300-0000-0000-000000000001', 'c4000000-4300-0000-0000-000000000001', 'SP-1', 5, 'draft');
insert into public.enrollments (id, user_id, group_id, status) values
  ('c6000000-4300-0000-0000-000000000001', 'c1111111-4300-1111-1111-111111111111', 'c5000000-4300-0000-0000-000000000001', 'pending');

select is((select expires_at from public.enrollments where id = 'c6000000-4300-0000-0000-000000000001'), null,
  'a registration waiting for payment has not started');

update public.enrollments set status = 'confirmed' where id = 'c6000000-4300-0000-0000-000000000001';
select is((select expires_at from public.enrollments where id = 'c6000000-4300-0000-0000-000000000001'),
  now() + interval '6 months', 'activation opens six months');

set local role authenticated;
set local request.jwt.claims = '{"sub":"c1111111-4300-1111-1111-111111111111","role":"authenticated"}';
select ok(private.has_course_access('c4000000-4300-0000-0000-000000000001'), 'the course is open');

reset role;
update public.enrollments set expires_at = now() - interval '1 day' where id = 'c6000000-4300-0000-0000-000000000001';
set local role authenticated;
set local request.jwt.claims = '{"sub":"c1111111-4300-1111-1111-111111111111","role":"authenticated"}';
select ok(not private.has_course_access('c4000000-4300-0000-0000-000000000001'), 'and closes after the end date');

reset role;
update public.enrollments set status = 'cancelled' where id = 'c6000000-4300-0000-0000-000000000001';
update public.enrollments set status = 'confirmed' where id = 'c6000000-4300-0000-0000-000000000001';
select is((select expires_at from public.enrollments where id = 'c6000000-4300-0000-0000-000000000001'),
  now() + interval '6 months', 'activating again after a cancellation opens a new period');

select * from finish();
rollback;
