-- A user number per account and a registration number per course and trainer, never given twice.
begin;
select plan(9);

insert into auth.users (id, email) values
  ('a1111111-4400-1111-1111-111111111111', 'pn-one@test.local'),
  ('a2222222-4400-2222-2222-222222222222', 'pn-two@test.local'),
  ('a3333333-4400-3333-3333-333333333333', 'pn-trainer@test.local'),
  ('a4444444-4400-4444-4444-444444444444', 'pn-other@test.local');
update public.profiles set trainer_code = 'QA' where id = 'a3333333-4400-3333-3333-333333333333';
update public.profiles set trainer_code = 'QB' where id = 'a4444444-4400-4444-4444-444444444444';

select is((select count(distinct user_no)::int from public.profiles
            where id in ('a1111111-4400-1111-1111-111111111111', 'a2222222-4400-2222-2222-222222222222')), 2,
  'two accounts never share a user number');

insert into public.programs (id, slug, title_ar, title_en, status) values
  ('a3000000-4400-0000-0000-000000000001', 'pn-prog', 'برنامج', 'Program', 'published');
insert into public.courses (id, program_id, slug, title_ar, title_en, status, code) values
  ('a4000000-4400-0000-0000-000000000001', 'a3000000-4400-0000-0000-000000000001', 'pn-one', 'أ', 'One', 'published', 'QQA');
insert into public.course_groups (id, course_id, code, capacity, status) values
  ('a5000000-4400-0000-0000-000000000001', 'a4000000-4400-0000-0000-000000000001', 'PN-G1', 10, 'open');

insert into public.enrollments (user_id, group_id, trainer_id) values
  ('a1111111-4400-1111-1111-111111111111', 'a5000000-4400-0000-0000-000000000001', 'a3333333-4400-3333-3333-333333333333');
insert into public.enrollments (user_id, group_id) values
  ('a2222222-4400-2222-2222-222222222222', 'a5000000-4400-0000-0000-000000000001');
select is((select reg_no from public.enrollments where user_id = 'a1111111-4400-1111-1111-111111111111'),
  'REG-QQA-QA-0001', 'the number holds the course, the trainer and the sequence');
select is((select reg_no from public.enrollments where user_id = 'a2222222-4400-2222-2222-222222222222'), null,
  'no number before there is a trainer');

update public.enrollments set trainer_id = 'a4444444-4400-4444-4444-444444444444'
 where user_id = 'a2222222-4400-2222-2222-222222222222';
select is((select reg_no from public.enrollments where user_id = 'a2222222-4400-2222-2222-222222222222'),
  'REG-QQA-QB-0001', 'each trainer has a sequence of their own');

update public.enrollments set trainer_id = 'a4444444-4400-4444-4444-444444444444', reg_no = 'X-1'
 where user_id = 'a1111111-4400-1111-1111-111111111111';
select is((select reg_no from public.enrollments where user_id = 'a1111111-4400-1111-1111-111111111111'),
  'REG-QQA-QA-0001', 'neither an edit nor a new trainer renumbers');

delete from public.enrollments where user_id = 'a1111111-4400-1111-1111-111111111111';
insert into public.enrollments (user_id, group_id, trainer_id) values
  ('a1111111-4400-1111-1111-111111111111', 'a5000000-4400-0000-0000-000000000001', 'a3333333-4400-3333-3333-333333333333');
select is((select reg_no from public.enrollments where user_id = 'a1111111-4400-1111-1111-111111111111'),
  'REG-QQA-QA-0002', 'a number that was given is never given again');

set local role authenticated;
set local request.jwt.claims = '{"sub":"a1111111-4400-1111-1111-111111111111","role":"authenticated"}';
select throws_ok($$update public.profiles set user_no = 1$$, '428C9', null, 'the user number cannot be changed');
select throws_ok($$update public.profiles set trainer_code = 'Z'$$, '42501', null, 'nobody gives themselves a trainer code');
select throws_ok($$select public.set_enrollment_trainer(gen_random_uuid(), 'a3333333-4400-3333-3333-333333333333')$$,
  '42501', null, 'a trainee cannot set a trainer');
reset role;

select * from finish();
rollback;
