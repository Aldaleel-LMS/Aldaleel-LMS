-- Admin dashboard, course ratings and the AI tutor allowance (migration 0013).
begin;
select plan(34);

insert into auth.users (id, email) values
  ('f1000000-0000-0000-0000-000000000001', 'd-admin@test.local'),
  ('f1000000-0000-0000-0000-000000000002', 'd-student@test.local'),
  ('f1000000-0000-0000-0000-000000000003', 'd-pending@test.local'),
  ('f1000000-0000-0000-0000-000000000004', 'd-trainer@test.local'),
  ('f1000000-0000-0000-0000-000000000005', 'd-done@test.local');
insert into public.user_roles (user_id, role_code) values
  ('f1000000-0000-0000-0000-000000000001', 'admin'),
  ('f1000000-0000-0000-0000-000000000004', 'trainer');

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
create function pg_temp.metric(p text, p_course uuid default null) returns numeric language sql as $$
  select value from public.admin_dashboard(current_date - 1, current_date + 1, p_course) where metric = p
$$;
grant execute on all functions in schema pg_temp to anon, authenticated;

-- ---------------------------------------------------------------- setup as admin
select pg_temp.as_user('f1000000-0000-0000-0000-000000000001');
insert into public.programs (id, slug, title_ar, title_en, status) values
  ('f2000000-0000-0000-0000-000000000001', 'd-prog', 'برنامج', 'Program', 'published');
insert into public.courses (id, program_id, slug, title_ar, title_en, status) values
  ('f3000000-0000-0000-0000-000000000001', 'f2000000-0000-0000-0000-000000000001', 'd-course-a', 'أ', 'A', 'published'),
  ('f3000000-0000-0000-0000-000000000002', 'f2000000-0000-0000-0000-000000000001', 'd-course-b', 'ب', 'B', 'published');
insert into public.course_groups (id, course_id, code, capacity, status) values
  ('f4000000-0000-0000-0000-000000000001', 'f3000000-0000-0000-0000-000000000001', 'D-A1', 10, 'open'),
  ('f4000000-0000-0000-0000-000000000002', 'f3000000-0000-0000-0000-000000000002', 'D-B1', 10, 'closed');
insert into public.enrollments (id, user_id, group_id, status) values
  ('f5000000-0000-0000-0000-000000000001', 'f1000000-0000-0000-0000-000000000002', 'f4000000-0000-0000-0000-000000000001', 'confirmed'),
  ('f5000000-0000-0000-0000-000000000002', 'f1000000-0000-0000-0000-000000000003', 'f4000000-0000-0000-0000-000000000001', 'pending'),
  ('f5000000-0000-0000-0000-000000000003', 'f1000000-0000-0000-0000-000000000005', 'f4000000-0000-0000-0000-000000000002', 'completed');
insert into public.payments (enrollment_id, amount_lyd, method, status) values
  ('f5000000-0000-0000-0000-000000000001', 150, 'cash', 'approved'),
  ('f5000000-0000-0000-0000-000000000003', 200, 'cash', 'approved'),
  ('f5000000-0000-0000-0000-000000000002', 75, 'bank_transfer', 'pending');

-- ---------------------------------------------------------------- visitor
select pg_temp.as_anon();
select throws_ok($$ select * from public.course_ratings $$, '42501', null, 'visitors cannot read ratings');
select throws_ok($$ select * from public.ai_usage $$, '42501', null, 'visitors cannot read tutor usage');
select throws_ok($$ select public.ai_claim_message() $$, '42501', null, 'visitors cannot use the tutor');
select throws_ok($$ select * from public.admin_dashboard(null, null) $$, '42501', null, 'visitors cannot read the dashboard');

-- ---------------------------------------------------------------- pending trainee
select pg_temp.as_user('f1000000-0000-0000-0000-000000000003');
select is((select eligible from public.ai_usage_today()), false, 'a trainee awaiting payment cannot use the tutor');
select throws_ok($$ select public.ai_claim_message() $$, '42501', null, 'claiming a message is refused while not eligible');
select throws_ok($$ insert into public.course_ratings (enrollment_id, rating) values ('f5000000-0000-0000-0000-000000000002', 5) $$,
  'P0001', null, 'a pending registration cannot be rated');

-- ---------------------------------------------------------------- active trainee
select pg_temp.as_user('f1000000-0000-0000-0000-000000000002');
select is((select eligible from public.ai_usage_today()), true, 'an active trainee can use the tutor');
select is(public.ai_claim_message(), 29, 'the first message leaves 29');
select lives_ok($$ select public.ai_claim_message() from generate_series(1, 29) $$, 'messages 2 to 30 are accepted');
select is((select used from public.ai_usage_today()), 30, 'thirty messages are counted');
select throws_ok($$ select public.ai_claim_message() $$, 'P0001', null, 'the 31st message of the day is refused');
select is((select used from public.ai_usage_today()), 30, 'a refused message is not counted');
select lives_ok($$ select public.ai_record_tokens(1200, 300) $$, 'token counts can be recorded');
select is((select tokens_in from public.ai_usage), 1200, 'tokens are added to today''s row');
select lives_ok($$ select public.ai_record_tokens(999999999, -5) $$, 'absurd token counts are clamped');
select is((select tokens_out from public.ai_usage), 300, 'negative counts add nothing');
select throws_ok($$ insert into public.ai_usage (user_id, message_count) values ('f1000000-0000-0000-0000-000000000002', 0) $$,
  '42501', null, 'nobody writes usage rows directly');
select throws_ok($$ update public.ai_usage set message_count = 0 $$, '42501', null, 'nobody resets their own counter');
select has_column('public', 'ai_usage', 'message_count', 'usage keeps counts');
select hasnt_column('public', 'ai_usage', 'content', 'usage never keeps the conversation');

select lives_ok($$ insert into public.course_ratings (enrollment_id, rating, comment) values ('f5000000-0000-0000-0000-000000000001', 4, 'Clear') $$,
  'an active trainee rates their course');
select is((select user_id from public.course_ratings), 'f1000000-0000-0000-0000-000000000002'::uuid, 'the rater is the registration owner');
select throws_ok($$ update public.course_ratings set rating = 9 $$, '23514', null, 'ratings stay between 1 and 5');
select throws_ok($$ insert into public.course_ratings (enrollment_id, rating) values ('f5000000-0000-0000-0000-000000000003', 1) $$,
  '42501', null, 'nobody rates someone else''s registration');
select throws_ok($$ select * from public.admin_dashboard(null, null) $$, '42501', null, 'a trainee cannot read the dashboard');
select throws_ok($$ select * from public.admin_ai_usage() $$, '42501', null, 'a trainee cannot read tutor totals');

-- ---------------------------------------------------------------- trainer, finished trainee
select pg_temp.as_user('f1000000-0000-0000-0000-000000000004');
select is(public.ai_claim_message(), 29, 'a trainer can use the tutor');
select pg_temp.as_user('f1000000-0000-0000-0000-000000000005');
insert into public.course_ratings (enrollment_id, rating) values ('f5000000-0000-0000-0000-000000000003', 5);
select is((select count(*)::int from public.course_ratings), 1, 'a trainee reads only their own rating');

-- ---------------------------------------------------------------- admin figures match the rows
select pg_temp.as_user('f1000000-0000-0000-0000-000000000001');
select is(
  array[pg_temp.metric('new_users'), pg_temp.metric('enrollments'), pg_temp.metric('enrollments_pending'),
        pg_temp.metric('enrollments_confirmed'), pg_temp.metric('enrollments_completed'),
        pg_temp.metric('payments_pending'), pg_temp.metric('payments_approved'), pg_temp.metric('revenue_lyd'),
        pg_temp.metric('open_groups'), pg_temp.metric('ratings'), pg_temp.metric('rating_average'),
        pg_temp.metric('ai_messages')],
  array[5, 3, 1, 1, 1, 1, 2, 350, 1, 2, 4.5, 31]::numeric[],
  'every overview figure equals the matching row count');
select is(
  array[pg_temp.metric('enrollments', 'f3000000-0000-0000-0000-000000000002'),
        pg_temp.metric('revenue_lyd', 'f3000000-0000-0000-0000-000000000002'),
        pg_temp.metric('ratings', 'f3000000-0000-0000-0000-000000000002'),
        pg_temp.metric('open_groups', 'f3000000-0000-0000-0000-000000000002')],
  array[1, 200, 1, 0]::numeric[],
  'the course filter narrows the figures');
select is((select value from public.admin_dashboard(current_date + 5, current_date + 6) where metric = 'enrollments'), 0::numeric,
  'a date range with no activity shows zero');
select is((select messages from public.admin_ai_usage()), 31, 'staff see daily tutor totals without names or text');
select is((select count(*)::int from public.course_ratings), 2, 'staff read every rating');

select * from finish();
rollback;
