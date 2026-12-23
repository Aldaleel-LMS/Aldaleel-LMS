-- Bloom level, answer feedback, learning path and diagnostic exam (migration 20261223013444).
begin;
select plan(10);

insert into auth.users (id, email, raw_user_meta_data) values
  ('fb000000-0000-0000-0000-000000000001', 'l-trainee@test.local', '{"full_name_ar":"متدرب"}'),
  ('fb000000-0000-0000-0000-000000000002', 'l-other@test.local', '{"full_name_ar":"آخر"}');
insert into public.programs (id, slug, title_ar, title_en, status) values
  ('fc000000-0000-0000-0000-000000000001', 'l-prog', 'برنامج', 'Program', 'published');
insert into public.courses (id, program_id, slug, title_ar, title_en, status) values
  ('fd000000-0000-0000-0000-0000000000c1', 'fc000000-0000-0000-0000-000000000001', 'l-course', 'دورة', 'Course', 'published');
insert into public.course_groups (id, course_id, code, capacity, status) values
  ('fe000000-0000-0000-0000-0000000000f1', 'fd000000-0000-0000-0000-0000000000c1', 'L-G1', 10, 'open');
insert into public.enrollments (id, user_id, group_id, status, amount_due_lyd) values
  ('ff000000-0000-0000-0000-000000000001', 'fb000000-0000-0000-0000-000000000001', 'fe000000-0000-0000-0000-0000000000f1', 'confirmed', 100);
insert into public.exams (id, course_id, title_ar, title_en, type, status, question_count, duration_min, pass_score, is_diagnostic) values
  ('f0000000-0000-0000-0000-0000000000d1', 'fd000000-0000-0000-0000-0000000000c1', 'تشخيصي', 'Diagnostic', 'practice', 'published', 1, 30, 80, true);

select is((select learning_path || ':' || start_unit from public.enrollments where id = 'ff000000-0000-0000-0000-000000000001'),
  'beginner:1', 'a registration starts on the beginner path from unit 1');

create function pg_temp.as_user(p uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', p, 'role', 'authenticated')::text, true);
end $$;
grant execute on all functions in schema pg_temp to authenticated;

select pg_temp.as_user('fb000000-0000-0000-0000-000000000002');
select throws_ok($$ select public.choose_learning_path('ff000000-0000-0000-0000-000000000001', 'advanced') $$,
  'P0002', 'Enrollment not found', 'a trainee cannot change another trainee''s path');
select pg_temp.as_user('fb000000-0000-0000-0000-000000000001');
select throws_ok($$ select public.choose_learning_path('ff000000-0000-0000-0000-000000000001', 'expert') $$,
  'P0001', 'Unknown path', 'an unknown path is refused');
select lives_ok($$ select public.choose_learning_path('ff000000-0000-0000-0000-000000000001', 'advanced') $$,
  'a trainee chooses the advanced path of their own registration');
select is((select learning_path from public.enrollments where id = 'ff000000-0000-0000-0000-000000000001'), 'advanced', 'the path is saved');

select set_config('role', 'postgres', true);
insert into public.exam_attempts (exam_id, user_id, attempt_no, submitted_at, score, passed, status)
  values ('f0000000-0000-0000-0000-0000000000d1', 'fb000000-0000-0000-0000-000000000001', 1, now(), 70, false, 'submitted');
select is((select start_unit from public.enrollments where id = 'ff000000-0000-0000-0000-000000000001'), 1,
  'below 80 percent on the diagnostic keeps the start at unit 1');
insert into public.exam_attempts (exam_id, user_id, attempt_no, submitted_at, score, passed, status)
  values ('f0000000-0000-0000-0000-0000000000d1', 'fb000000-0000-0000-0000-000000000001', 2, now(), 85, true, 'submitted');
select is((select start_unit from public.enrollments where id = 'ff000000-0000-0000-0000-000000000001'), 4,
  '80 percent or more on the diagnostic starts the advanced path from unit 4');

select pg_temp.as_user('fb000000-0000-0000-0000-000000000001');
select lives_ok($$ select public.choose_learning_path('ff000000-0000-0000-0000-000000000001', 'beginner') $$, 'the trainee goes back to the beginner path');
select is((select start_unit from public.enrollments where id = 'ff000000-0000-0000-0000-000000000001'), 1, 'the beginner path starts from unit 1 again');
select is((select count(*)::int from public.my_bloom_performance('fd000000-0000-0000-0000-0000000000c1')), 0,
  'no Bloom figures without tagged answers');

select * from finish();
rollback;
