-- A matching question scores only when every pair is right.
begin;

-- This file tests other rules; who may edit content is covered by 530_trainer_only_content.
do $$ declare p record; begin
  for p in select schemaname, tablename, policyname from pg_policies where policyname like '%: trainer only %' loop
    execute format('drop policy %I on %I.%I', p.policyname, p.schemaname, p.tablename);
  end loop;
end $$;
select plan(4);

insert into auth.users (id, email) values
  ('a1111111-3500-1111-1111-111111111111', 'mg-admin@test.local'),
  ('a2222222-3500-2222-2222-222222222222', 'mg-student@test.local');
insert into public.user_roles (user_id, role_code) values ('a1111111-3500-1111-1111-111111111111', 'admin');
create function pg_temp.as_user(p uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', p, 'role', 'authenticated')::text, true);
end $$;
-- One attempt with the given pairs, returning its score.
create function pg_temp.score(p jsonb) returns numeric language plpgsql as $$
declare v uuid;
begin
  v := public.start_exam_attempt('a8000000-3500-0000-0000-000000000001');
  perform public.save_exam_matches(v, 'a6000000-3500-0000-0000-000000000001', p, false);
  perform public.submit_exam_attempt(v);
  return (select score from public.exam_attempts where id = v);
end $$;

grant execute on all functions in schema pg_temp to authenticated;

select pg_temp.as_user('a1111111-3500-1111-1111-111111111111');
insert into public.programs (id, slug, title_ar, title_en, status) values
  ('a3000000-3500-0000-0000-000000000001', 'mg-prog', 'برنامج', 'Program', 'published');
insert into public.courses (id, program_id, slug, title_ar, title_en, status) values
  ('a4000000-3500-0000-0000-000000000001', 'a3000000-3500-0000-0000-000000000001', 'mg-course', 'دورة', 'Course', 'published');
insert into public.course_groups (id, course_id, code, capacity, status) values
  ('a5000000-3500-0000-0000-000000000001', 'a4000000-3500-0000-0000-000000000001', 'MG-G1', 10, 'open');
insert into public.enrollments (user_id, group_id, status) values
  ('a2222222-3500-2222-2222-222222222222', 'a5000000-3500-0000-0000-000000000001', 'confirmed');
insert into public.question_bank (id, stem_en, type) values ('a6000000-3500-0000-0000-000000000001', 'pairs', 'matching');
insert into public.question_answers (id, question_id, label_en, match_en, is_correct, sort_order) values
  ('a7000000-3500-0000-0000-000000000001', 'a6000000-3500-0000-0000-000000000001', 'Left 1', 'Right 1', true, 1),
  ('a7000000-3500-0000-0000-000000000002', 'a6000000-3500-0000-0000-000000000001', 'Left 2', 'Right 2', true, 2);
update public.question_bank set status = 'approved' where id = 'a6000000-3500-0000-0000-000000000001';
insert into public.exams (id, course_id, title_ar, title_en, duration_min, pass_score, max_attempts, status, allow_review) values
  ('a8000000-3500-0000-0000-000000000001', 'a4000000-3500-0000-0000-000000000001', 'اختبار', 'Matching', 30, 70, null, 'published', true);
insert into public.exam_questions (exam_id, question_id, sort_order) values
  ('a8000000-3500-0000-0000-000000000001', 'a6000000-3500-0000-0000-000000000001', 1);

select pg_temp.as_user('a2222222-3500-2222-2222-222222222222');
select is(pg_temp.score('{"a7000000-3500-0000-0000-000000000001":"Right 1","a7000000-3500-0000-0000-000000000002":"Right 2"}'),
  100.00, 'every pair right earns the question');
select is(pg_temp.score('{"a7000000-3500-0000-0000-000000000001":"Right 1","a7000000-3500-0000-0000-000000000002":"Right 1"}'),
  0.00, 'one wrong pair earns nothing');
select is(pg_temp.score('{"a7000000-3500-0000-0000-000000000001":"Right 1"}'),
  0.00, 'a missing pair earns nothing');
select throws_ok($$ select pg_temp.score('{"a7000000-3500-0000-0000-000000000009":"Right 1"}') $$,
  'P0001', null, 'an item of another question is refused');

select * from finish();
rollback;
