-- The exam screen's questions carry no answer key.
begin;

-- This file tests other rules; who may edit content is covered by 530_trainer_only_content.
do $$ declare p record; begin
  for p in select schemaname, tablename, policyname from pg_policies where policyname like '%: trainer only %' loop
    execute format('drop policy %I on %I.%I', p.policyname, p.schemaname, p.tablename);
  end loop;
end $$;
select plan(4);

insert into auth.users (id, email) values ('a1111111-3600-1111-1111-111111111111', 'ep-admin@test.local'),
  ('a2222222-3600-2222-2222-222222222222', 'ep-stranger@test.local');
insert into public.user_roles (user_id, role_code) values ('a1111111-3600-1111-1111-111111111111', 'admin');
create temp table t_att (id uuid) on commit drop;
grant all on t_att to authenticated;
select set_config('role', 'authenticated', true);
select set_config('request.jwt.claims', '{"sub":"a1111111-3600-1111-1111-111111111111","role":"authenticated"}', true);

insert into public.programs (id, slug, title_ar, title_en, status) values
  ('a3000000-3600-0000-0000-000000000001', 'ep-prog', 'برنامج', 'Program', 'published');
insert into public.courses (id, program_id, slug, title_ar, title_en, status) values
  ('a4000000-3600-0000-0000-000000000001', 'a3000000-3600-0000-0000-000000000001', 'ep-course', 'دورة', 'Course', 'published');
insert into public.question_bank (id, stem_en, type) values ('a6000000-3600-0000-0000-000000000001', 'pairs', 'matching');
insert into public.question_answers (question_id, label_en, match_en, is_correct, sort_order) values
  ('a6000000-3600-0000-0000-000000000001', 'Left 1', 'Right 1', true, 1),
  ('a6000000-3600-0000-0000-000000000001', 'Left 2', 'Right 2', true, 2);
update public.question_bank set status = 'approved' where id = 'a6000000-3600-0000-0000-000000000001';
insert into public.exams (id, course_id, title_ar, title_en, duration_min, pass_score, max_attempts, status, allow_review) values
  ('a8000000-3600-0000-0000-000000000001', 'a4000000-3600-0000-0000-000000000001', 'اختبار', 'Paper', 30, 70, null, 'published', true);
insert into public.exam_questions (exam_id, question_id, sort_order) values
  ('a8000000-3600-0000-0000-000000000001', 'a6000000-3600-0000-0000-000000000001', 1);
insert into t_att select public.start_exam_attempt('a8000000-3600-0000-0000-000000000001');

select is((select jsonb_array_length(public.attempt_paper((select id from t_att)) -> 0 -> 'targets')), 2,
  'matching sends its texts as a separate list');
select ok((select public.attempt_paper((select id from t_att))::text not like '%is_correct%'
           and public.attempt_paper((select id from t_att))::text not like '%match_en%'),
  'the paper carries no answer key');
select throws_ok($$ select public.attempt_result((select id from t_att)) $$, '42501', null,
  'no result before submitting');
select set_config('request.jwt.claims', '{"sub":"a2222222-3600-2222-2222-222222222222","role":"authenticated"}', true);
select throws_ok($$ select public.attempt_paper((select id from t_att)) $$, '42501', null,
  'another person cannot read the attempt');

select * from finish();
rollback;
