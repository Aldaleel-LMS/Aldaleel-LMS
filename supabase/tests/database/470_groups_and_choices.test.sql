-- Automatic group codes, placing a trainee in a trainer's group, and the sign-up choice.
begin;
select plan(7);

insert into public.programs (id, slug, title_ar, title_en, status) values
  ('f3000000-4700-0000-0000-000000000001', 'gc-prog', 'برنامج', 'Program', 'published');
insert into public.courses (id, program_id, slug, title_ar, title_en, status, code) values
  ('f4000000-4700-0000-0000-000000000001', 'f3000000-4700-0000-0000-000000000001', 'gc-one', 'أ', 'One', 'published', 'QQD');
insert into public.course_pricing (course_id, amount_lyd, is_published) values
  ('f4000000-4700-0000-0000-000000000001', 100, true);

insert into auth.users (id, email) values
  ('f1111111-4700-1111-1111-111111111111', 'gc-registrar@test.local'),
  ('f2222222-4700-2222-2222-222222222222', 'gc-trainer@test.local'),
  ('f3333333-4700-3333-3333-333333333333', 'gc-other@test.local');
insert into public.user_roles (user_id, role_code) values
  ('f1111111-4700-1111-1111-111111111111', 'registrar'),
  ('f2222222-4700-2222-2222-222222222222', 'trainer'),
  ('f3333333-4700-3333-3333-333333333333', 'trainer');
update public.profiles set trainer_code = 'QC' where id = 'f2222222-4700-2222-2222-222222222222';
update public.profiles set trainer_code = 'QD' where id = 'f3333333-4700-3333-3333-333333333333';

insert into auth.users (id, email, raw_user_meta_data) values
  ('f5555555-4700-5555-5555-555555555555', 'gc-trainee@test.local',
   '{"course_id":"f4000000-4700-0000-0000-000000000001","trainer_id":"f2222222-4700-2222-2222-222222222222"}');
select is((select wanted_trainer_id from public.profiles where id = 'f5555555-4700-5555-5555-555555555555'),
  'f2222222-4700-2222-2222-222222222222'::uuid, 'the chosen trainer is kept');

insert into public.course_groups (id, course_id, capacity, status) values
  ('f6000000-4700-0000-0000-000000000001', 'f4000000-4700-0000-0000-000000000001', 5, 'open'),
  ('f6000000-4700-0000-0000-000000000002', 'f4000000-4700-0000-0000-000000000001', 5, 'open');
select is((select code from public.course_groups where id = 'f6000000-4700-0000-0000-000000000001'), 'QQD-G-01', 'a group numbers itself');
select is((select code from public.course_groups where id = 'f6000000-4700-0000-0000-000000000002'), 'QQD-G-02', 'each group has its own code');
insert into public.group_trainers (group_id, trainer_id) values
  ('f6000000-4700-0000-0000-000000000001', 'f2222222-4700-2222-2222-222222222222');

set local role authenticated;
set local request.jwt.claims = '{"sub":"f1111111-4700-1111-1111-111111111111","role":"authenticated"}';
select throws_ok($$select public.registration_enroll(array['f5555555-4700-5555-5555-555555555555']::uuid[],
  'f4000000-4700-0000-0000-000000000001', 'f3333333-4700-3333-3333-333333333333', date '2026-12-27',
  'f6000000-4700-0000-0000-000000000001')$$, 'P0001', 'This group is not available for the course and trainer',
  'another trainer''s group is refused');
select is(public.registration_enroll(array['f5555555-4700-5555-5555-555555555555']::uuid[],
  'f4000000-4700-0000-0000-000000000001', 'f2222222-4700-2222-2222-222222222222', date '2026-12-27',
  'f6000000-4700-0000-0000-000000000001'), 1, 'the trainee joins the trainer''s group');
select is((select free from public.registration_groups() where code = 'QQD-G-01'), 4, 'a seat is taken');
reset role;
select is((select group_id from public.enrollments where user_id = 'f5555555-4700-5555-5555-555555555555'),
  'f6000000-4700-0000-0000-000000000001'::uuid, 'in the chosen group');

select * from finish();
rollback;
