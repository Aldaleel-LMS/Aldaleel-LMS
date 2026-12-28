-- The Subscribers tab: chosen length, edit, cancel and delete.
begin;
select plan(9);

insert into public.programs (id, slug, title_ar, title_en, status) values
  ('f3000000-5000-0000-0000-000000000001', 'sb-prog', 'برنامج', 'Program', 'published');
insert into public.courses (id, program_id, slug, title_ar, title_en, status, code) values
  ('f4000000-5000-0000-0000-000000000001', 'f3000000-5000-0000-0000-000000000001', 'sb-one', 'أ', 'One', 'published', 'SBS');
insert into public.course_pricing (course_id, amount_lyd, is_published) values
  ('f4000000-5000-0000-0000-000000000001', 100, true);

insert into auth.users (id, email) values
  ('f1111111-5000-1111-1111-111111111111', 'sb-registrar@test.local'),
  ('f2222222-5000-2222-2222-222222222222', 'sb-trainer@test.local'),
  ('f5555555-5000-5555-5555-555555555555', 'sb-trainee@test.local'),
  ('f7777777-5000-7777-7777-777777777777', 'sb-mistake@test.local');
insert into public.user_roles (user_id, role_code) values
  ('f1111111-5000-1111-1111-111111111111', 'registrar'),
  ('f2222222-5000-2222-2222-222222222222', 'trainer');
update public.profiles set trainer_code = 'SB' where id = 'f2222222-5000-2222-2222-222222222222';

set local role authenticated;
set local request.jwt.claims = '{"sub":"f1111111-5000-1111-1111-111111111111","role":"authenticated"}';
select is(public.registration_enroll(
  array['f5555555-5000-5555-5555-555555555555', 'f7777777-5000-7777-7777-777777777777']::uuid[],
  'f4000000-5000-0000-0000-000000000001', 'f2222222-5000-2222-2222-222222222222', date '2026-12-29',
  null, 3), 2, 'two trainees subscribe');
select is((select months from public.subscriptions_list() where user_id = 'f5555555-5000-5555-5555-555555555555'),
  3, 'the chosen length is kept');
reset role;
update public.enrollments set status = 'confirmed' where user_id = 'f5555555-5000-5555-5555-555555555555';
select is((select expires_at - confirmed_at from public.enrollments where user_id = 'f5555555-5000-5555-5555-555555555555'),
  (select (confirmed_at + interval '3 months') - confirmed_at from public.enrollments where user_id = 'f5555555-5000-5555-5555-555555555555'),
  'and sets the end date when it starts');

set local role authenticated;
set local request.jwt.claims = '{"sub":"f1111111-5000-1111-1111-111111111111","role":"authenticated"}';
select public.subscription_edit(
  (select id from public.subscriptions_list() where user_id = 'f5555555-5000-5555-5555-555555555555'),
  'f2222222-5000-2222-2222-222222222222', date '2026-12-29', 12);
select ok((select expires_at > now() + interval '11 months' from public.subscriptions_list()
  where user_id = 'f5555555-5000-5555-5555-555555555555'), 'a longer length moves the end date');
select throws_ok($$select public.subscription_delete(
  (select id from public.subscriptions_list() where user_id = 'f5555555-5000-5555-5555-555555555555'))$$,
  'P0001', 'It has a history: cancel it instead', 'an active subscription is not deleted');
select public.subscription_cancel(
  (select id from public.subscriptions_list() where user_id = 'f5555555-5000-5555-5555-555555555555'));
select is((select status from public.subscriptions_list() where user_id = 'f5555555-5000-5555-5555-555555555555'),
  'cancelled', 'a cancelled subscription stays listed');
select ok((select code like 'REG-SBS-SB-%' from public.subscriptions_list()
  where user_id = 'f5555555-5000-5555-5555-555555555555'), 'with its number');
select public.subscription_delete(
  (select id from public.subscriptions_list() where user_id = 'f7777777-5000-7777-7777-777777777777'));
select is((select count(*)::int from public.subscriptions_list() where user_id = 'f7777777-5000-7777-7777-777777777777'),
  0, 'an unpaid mistake can be deleted');

set local request.jwt.claims = '{"sub":"f5555555-5000-5555-5555-555555555555","role":"authenticated"}';
select throws_ok($$select * from public.subscriptions_list()$$, '42501', 'Not allowed', 'a trainee cannot list them');

select * from finish();
rollback;
