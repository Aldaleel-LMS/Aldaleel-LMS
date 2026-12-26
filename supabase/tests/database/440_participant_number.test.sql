-- A user number per account, and a trainee number per course that is never given twice.
begin;
select plan(8);

insert into auth.users (id, email) values
  ('a1111111-4400-1111-1111-111111111111', 'pn-one@test.local'),
  ('a2222222-4400-2222-2222-222222222222', 'pn-two@test.local');

select is((select count(distinct user_no)::int from public.profiles
            where id in ('a1111111-4400-1111-1111-111111111111', 'a2222222-4400-2222-2222-222222222222')), 2,
  'two accounts never share a user number');

insert into public.programs (id, slug, title_ar, title_en, status) values
  ('a3000000-4400-0000-0000-000000000001', 'pn-prog', 'برنامج', 'Program', 'published');
insert into public.courses (id, program_id, slug, title_ar, title_en, status, code) values
  ('a4000000-4400-0000-0000-000000000001', 'a3000000-4400-0000-0000-000000000001', 'pn-one', 'أ', 'One', 'published', 'QQA'),
  ('a4000000-4400-0000-0000-000000000002', 'a3000000-4400-0000-0000-000000000001', 'pn-two', 'ب', 'Two', 'published', 'QQB');
insert into public.courses (id, program_id, slug, title_ar, title_en, status) values
  ('a4000000-4400-0000-0000-000000000003', 'a3000000-4400-0000-0000-000000000001', 'pn-three', 'ج', 'ZZQ Exam Preparation', 'published');
select is((select code from public.courses where id = 'a4000000-4400-0000-0000-000000000003'), 'ZZQ',
  'a course without a code takes it from its title');

insert into public.course_groups (id, course_id, code, capacity, status) values
  ('a5000000-4400-0000-0000-000000000001', 'a4000000-4400-0000-0000-000000000001', 'PN-G1', 10, 'open'),
  ('a5000000-4400-0000-0000-000000000002', 'a4000000-4400-0000-0000-000000000002', 'PN-G2', 10, 'open');
insert into public.enrollments (user_id, group_id) values
  ('a1111111-4400-1111-1111-111111111111', 'a5000000-4400-0000-0000-000000000001'),
  ('a2222222-4400-2222-2222-222222222222', 'a5000000-4400-0000-0000-000000000001');
select results_eq(
  $$select trainee_code from public.enrollments where group_id = 'a5000000-4400-0000-0000-000000000001' order by 1$$,
  array['QQA-0001', 'QQA-0002'], 'numbers follow the order of registration');
insert into public.enrollments (user_id, group_id) values
  ('a1111111-4400-1111-1111-111111111111', 'a5000000-4400-0000-0000-000000000002');
select is((select trainee_code from public.enrollments where group_id = 'a5000000-4400-0000-0000-000000000002'), 'QQB-0001',
  'each course has its own sequence');

update public.enrollments set trainee_code = 'X-1' where group_id = 'a5000000-4400-0000-0000-000000000002';
select is((select trainee_code from public.enrollments where group_id = 'a5000000-4400-0000-0000-000000000002'), 'QQB-0001',
  'a trainee number cannot be changed');

delete from public.enrollments where user_id = 'a2222222-4400-2222-2222-222222222222';
insert into public.enrollments (user_id, group_id) values
  ('a2222222-4400-2222-2222-222222222222', 'a5000000-4400-0000-0000-000000000001');
select is((select trainee_code from public.enrollments where user_id = 'a2222222-4400-2222-2222-222222222222'), 'QQA-0003',
  'a number that was given is never given again');

set local role authenticated;
set local request.jwt.claims = '{"sub":"a1111111-4400-1111-1111-111111111111","role":"authenticated"}';
select throws_ok($$update public.profiles set user_no = 1$$, '428C9', null, 'the user number cannot be changed');
select throws_ok($$select * from private.trainee_counters$$, '42501', null, 'the counters are closed');
reset role;

select * from finish();
rollback;
