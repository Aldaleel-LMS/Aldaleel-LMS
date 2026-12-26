-- Registering waits for payment; recording the money opens the course.
begin;
select plan(8);

insert into auth.users (id, email) values
  ('c1111111-4200-1111-1111-111111111111', 'rc-registrar@test.local'),
  ('c2222222-4200-2222-2222-222222222222', 'rc-trainee@test.local');
insert into public.user_roles (user_id, role_code) values
  ('c1111111-4200-1111-1111-111111111111', 'registrar');
insert into public.programs (id, slug, title_ar, title_en, status) values
  ('c3000000-4200-0000-0000-000000000001', 'rc-prog', 'برنامج', 'Program', 'published');
insert into public.courses (id, program_id, slug, title_ar, title_en, status) values
  ('c4000000-4200-0000-0000-000000000001', 'c3000000-4200-0000-0000-000000000001', 'rc-course', 'دورة', 'Course', 'published');
insert into public.course_pricing (course_id, amount_lyd, is_published) values
  ('c4000000-4200-0000-0000-000000000001', 3000, true);
insert into auth.users (id, email) values ('c5555555-4200-5555-5555-555555555555', 'trainer-420@test.local');
insert into public.user_roles (user_id, role_code) values ('c5555555-4200-5555-5555-555555555555', 'trainer');
update public.profiles set trainer_code = 'TB' where id = 'c5555555-4200-5555-5555-555555555555';

set local role authenticated;
set local request.jwt.claims = '{"sub":"c1111111-4200-1111-1111-111111111111","role":"authenticated"}';
select is(public.registration_enroll(array['c2222222-4200-2222-2222-222222222222']::uuid[],
  'c4000000-4200-0000-0000-000000000001', 'c5555555-4200-5555-5555-555555555555', date '2026-12-26'), 1, 'the trainee is added to the course');
select is((select status from public.collection_list() where course_en = 'Course'), 'pending',
  'the registration waits for payment');
select throws_ok($$select public.registrar_record_payment(
  (select enrollment_id from public.collection_list() where course_en = 'Course'), 1000, 'cash', date '2026-01-01')$$,
  'P0001', 'This course is paid in full', 'no part payment unless the course allows it');
reset role;
update public.courses set first_payment_percent = 40 where id = 'c4000000-4200-0000-0000-000000000001';
set local role authenticated;
set local request.jwt.claims = '{"sub":"c1111111-4200-1111-1111-111111111111","role":"authenticated"}';
select is((select first_part::int from public.collection_list() where course_en = 'Course'), 1200,
  'the first part is the set share of the fee');
select lives_ok($$select public.registrar_record_payment(
  (select enrollment_id from public.collection_list() where course_en = 'Course'), 3000, 'cash', date '2026-01-01')$$,
  'the same manager records the money');
select is((select status || ' ' || paid::int from public.collection_list() where course_en = 'Course'), 'confirmed 3000',
  'payment opens the course');
select ok((select receipt_no is not null from public.collection_list() where course_en = 'Course'), 'a receipt is issued');

set local request.jwt.claims = '{"sub":"c2222222-4200-2222-2222-222222222222","role":"authenticated"}';
select throws_ok($$select * from public.collection_list()$$, '42501', null, 'a trainee cannot open the collection list');

select * from finish();
rollback;
