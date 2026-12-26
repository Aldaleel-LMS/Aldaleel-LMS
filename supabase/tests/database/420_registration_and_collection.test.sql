-- Registering waits for payment; only the collection manager records money.
begin;
select plan(7);

insert into auth.users (id, email) values
  ('c1111111-4200-1111-1111-111111111111', 'rc-registrar@test.local'),
  ('c2222222-4200-2222-2222-222222222222', 'rc-trainee@test.local'),
  ('c3333333-4200-3333-3333-333333333333', 'rc-collector@test.local');
insert into public.user_roles (user_id, role_code) values
  ('c1111111-4200-1111-1111-111111111111', 'registrar'),
  ('c3333333-4200-3333-3333-333333333333', 'collector');
insert into public.programs (id, slug, title_ar, title_en, status) values
  ('c3000000-4200-0000-0000-000000000001', 'rc-prog', 'برنامج', 'Program', 'published');
insert into public.courses (id, program_id, slug, title_ar, title_en, status) values
  ('c4000000-4200-0000-0000-000000000001', 'c3000000-4200-0000-0000-000000000001', 'rc-course', 'دورة', 'Course', 'published');

set local role authenticated;
set local request.jwt.claims = '{"sub":"c1111111-4200-1111-1111-111111111111","role":"authenticated"}';
select is(public.registration_enroll(array['c2222222-4200-2222-2222-222222222222']::uuid[],
  'c4000000-4200-0000-0000-000000000001', null, 3000, date '2026-12-26'), 1, 'the trainee is added to the course');
select is((select status from public.collection_list() where course_en = 'Course'), 'pending',
  'the registration waits for payment');
select throws_ok($$select public.registrar_record_payment(
  (select enrollment_id from public.collection_list() where course_en = 'Course'), 3000, 'cash', date '2026-01-01')$$,
  '42501', null, 'the registration manager cannot record money');

set local request.jwt.claims = '{"sub":"c3333333-4200-3333-3333-333333333333","role":"authenticated"}';
select throws_ok($$select public.registration_enroll(array['c2222222-4200-2222-2222-222222222222']::uuid[],
  'c4000000-4200-0000-0000-000000000001', null, 1, date '2026-12-26')$$,
  '42501', null, 'the collection manager cannot register');
select lives_ok($$select public.registrar_record_payment(
  (select enrollment_id from public.collection_list() where course_en = 'Course'), 3000, 'cash', date '2026-01-01')$$,
  'the collection manager records the money');
select is((select status || ' ' || paid::int from public.collection_list() where course_en = 'Course'), 'confirmed 3000',
  'payment opens the course');
select ok((select receipt_no is not null from public.collection_list() where course_en = 'Course'), 'a receipt is issued');

select * from finish();
rollback;
