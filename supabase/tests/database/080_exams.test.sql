-- Question bank, exams, attempts and grading (migration 0007).
begin;

-- This file tests other rules; who may edit content is covered by 530_trainer_only_content.
do $$ declare p record; begin
  for p in select schemaname, tablename, policyname from pg_policies where policyname like '%: trainer only %' loop
    execute format('drop policy %I on %I.%I', p.policyname, p.schemaname, p.tablename);
  end loop;
end $$;
select plan(42);

insert into auth.users (id, email) values
  ('b1111111-1111-1111-1111-111111111111', 'x-admin@test.local'),
  ('b2222222-2222-2222-2222-222222222222', 'x-student@test.local'),
  ('b3333333-3333-3333-3333-333333333333', 'x-pending@test.local'),
  ('b4444444-4444-4444-4444-444444444444', 'x-stranger@test.local'),
  ('b5555555-5555-5555-5555-555555555555', 'x-trainer@test.local');
insert into public.user_roles (user_id, role_code) values
  ('b1111111-1111-1111-1111-111111111111', 'admin'),
  ('b5555555-5555-5555-5555-555555555555', 'trainer');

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
grant execute on all functions in schema pg_temp to anon, authenticated;

-- ---------------------------------------------------------------- setup as admin
select pg_temp.as_user('b1111111-1111-1111-1111-111111111111');
insert into public.programs (id, slug, title_ar, title_en, status) values
  ('c1000000-0000-0000-0000-000000000001', 'x-prog', 'برنامج', 'Program', 'published');
insert into public.courses (id, program_id, slug, title_ar, title_en, status) values
  ('c2000000-0000-0000-0000-000000000001', 'c1000000-0000-0000-0000-000000000001', 'x-course', 'دورة', 'Course', 'published');
insert into public.course_groups (id, course_id, code, capacity, status) values
  ('c3000000-0000-0000-0000-000000000001', 'c2000000-0000-0000-0000-000000000001', 'X-G1', 10, 'open');
insert into public.enrollments (user_id, group_id, status) values
  ('b2222222-2222-2222-2222-222222222222', 'c3000000-0000-0000-0000-000000000001', 'confirmed'),
  ('b3333333-3333-3333-3333-333333333333', 'c3000000-0000-0000-0000-000000000001', 'pending');
insert into public.group_trainers (group_id, trainer_id) values
  ('c3000000-0000-0000-0000-000000000001', 'b5555555-5555-5555-5555-555555555555');

insert into public.question_bank (id, stem_en, status) values
  ('d1000000-0000-0000-0000-000000000001', 'Q1', 'draft'),
  ('d1000000-0000-0000-0000-000000000002', 'Q2', 'draft');
insert into public.question_answers (id, question_id, label_en, is_correct, sort_order) values
  ('e1000000-0000-0000-0000-000000000011', 'd1000000-0000-0000-0000-000000000001', 'right', true, 1),
  ('e1000000-0000-0000-0000-000000000012', 'd1000000-0000-0000-0000-000000000001', 'wrong', false, 2),
  ('e1000000-0000-0000-0000-000000000021', 'd1000000-0000-0000-0000-000000000002', 'right', true, 1);

select throws_ok($$ update public.question_bank set status = 'approved' where id = 'd1000000-0000-0000-0000-000000000002' $$,
  'P0001', null, 'a question with fewer than two answers cannot be approved');
insert into public.question_answers (id, question_id, label_en, is_correct, sort_order) values
  ('e1000000-0000-0000-0000-000000000022', 'd1000000-0000-0000-0000-000000000002', 'wrong', false, 2);
select lives_ok($$ update public.question_bank set status = 'approved'
  where id in ('d1000000-0000-0000-0000-000000000001', 'd1000000-0000-0000-0000-000000000002') $$,
  'complete questions are approved');
select is((select approved_by from public.question_bank where id = 'd1000000-0000-0000-0000-000000000001'),
  'b1111111-1111-1111-1111-111111111111'::uuid, 'approval records the approver');
select throws_ok($$ update public.question_answers set is_correct = false where id = 'e1000000-0000-0000-0000-000000000011' $$,
  'P0001', null, 'an approved question''s answer key cannot change');
select throws_ok($$ update public.question_bank set status = 'draft' where id = 'd1000000-0000-0000-0000-000000000001' $$,
  'P0001', null, 'an approved question can only be archived, not reopened');
select throws_ok($$ update public.question_bank set stem_en = 'Changed' where id = 'd1000000-0000-0000-0000-000000000001' $$,
  'P0001', null, 'an approved question''s text cannot change');
select lives_ok($$ update public.question_bank set explanation_en = 'Because…', explanation_ar = 'لأن…'
  where id = 'd1000000-0000-0000-0000-000000000001' $$,
  'an approved question''s explanation can still be written');

insert into public.question_bank (id, stem_en) values ('d1000000-0000-0000-0000-000000000009', 'Draft');
insert into public.exams (id, course_id, title_ar, title_en, duration_min, pass_score, max_attempts, status, shuffle_questions) values
  ('f1000000-0000-0000-0000-000000000001', 'c2000000-0000-0000-0000-000000000001', 'اختبار', 'Exam', 30, 70, 2, 'published', false),
  ('f1000000-0000-0000-0000-000000000002', 'c2000000-0000-0000-0000-000000000001', 'مسودة', 'Draft exam', 30, 70, null, 'draft', false),
  ('f1000000-0000-0000-0000-000000000003', 'c2000000-0000-0000-0000-000000000001', 'بلا مراجعة', 'No review', 30, 50, null, 'published', false);
update public.exams set allow_review = false where id = 'f1000000-0000-0000-0000-000000000003';
select throws_ok($$ insert into public.exam_questions (exam_id, question_id)
  values ('f1000000-0000-0000-0000-000000000001', 'd1000000-0000-0000-0000-000000000009') $$,
  'P0001', null, 'a draft question cannot go into an exam');
insert into public.exam_questions (exam_id, question_id, sort_order) values
  ('f1000000-0000-0000-0000-000000000001', 'd1000000-0000-0000-0000-000000000001', 1),
  ('f1000000-0000-0000-0000-000000000001', 'd1000000-0000-0000-0000-000000000002', 2),
  ('f1000000-0000-0000-0000-000000000003', 'd1000000-0000-0000-0000-000000000001', 1);

-- ---------------------------------------------------------------- visitor
select pg_temp.as_anon();
select throws_ok($$ select * from public.question_answers $$, '42501', null, 'visitors cannot touch answer keys');
select throws_ok($$ select * from public.exams $$, '42501', null, 'visitors cannot list exams');

-- ---------------------------------------------------------------- trainer proposals
select pg_temp.as_user('b5555555-5555-5555-5555-555555555555');
select lives_ok($$ insert into public.question_bank (id, stem_en, status) values
  ('d1000000-0000-0000-0000-000000000050', 'Proposal', 'review') $$, 'a trainer proposes a question for review');
select is((select count(*)::int from public.question_bank), 1, 'a trainer sees only their own proposals');
select throws_ok($$ update public.question_bank set status = 'approved' where id = 'd1000000-0000-0000-0000-000000000050' $$,
  '42501', null, 'a trainer cannot approve');
select is((select count(*)::int from public.question_answers where question_id = 'd1000000-0000-0000-0000-000000000001'), 0,
  'a trainer cannot read approved answer keys');
select ok((select count(*) from public.exams) > 2, 'a trainer also sees the draft exams of the course they present');

-- ---------------------------------------------------------------- outsiders
select pg_temp.as_user('b4444444-4444-4444-4444-444444444444');
select is((select count(*)::int from public.exams), 0, 'a stranger sees no exams');
select throws_ok($$ select public.start_exam_attempt('f1000000-0000-0000-0000-000000000001') $$,
  '42501', null, 'a stranger cannot start an exam');
select pg_temp.as_user('b3333333-3333-3333-3333-333333333333');
select throws_ok($$ select public.start_exam_attempt('f1000000-0000-0000-0000-000000000001') $$,
  '42501', null, 'a trainee whose payment is pending cannot start an exam');

-- ---------------------------------------------------------------- confirmed trainee
select pg_temp.as_user('b2222222-2222-2222-2222-222222222222');
select is((select count(*)::int from public.question_bank), 0, 'a trainee cannot read the question bank');
select is((select count(*)::int from public.question_answers), 0, 'a trainee cannot read answer keys');
select results_eq($$ select title_en from public.exams order by title_en $$, array['Exam', 'No review'],
  'a trainee sees published exams of their course only');
select throws_ok($$ select public.start_exam_attempt('f1000000-0000-0000-0000-000000000002') $$,
  '42501', null, 'a draft exam cannot be started');

create temp table t_att (id uuid) on commit drop;
grant all on t_att to authenticated;
insert into t_att select public.start_exam_attempt('f1000000-0000-0000-0000-000000000001');
select is(public.start_exam_attempt('f1000000-0000-0000-0000-000000000001'), (select id from t_att),
  'starting again resumes the open attempt');
select is((select count(*)::int from public.attempt_questions((select id from t_att))), 2, 'the attempt has both questions');
select is((select count(*)::int from public.attempt_questions((select id from t_att)) q, jsonb_array_elements(q.answers) a
           where a ? 'is_correct'), 0, 'the questions sent to the trainee carry no answer key');
select is((select max(choose) from public.attempt_items((select id from t_att))), 1,
  'each question says how many answers to choose');
select ok((select deadline_at between now() + interval '29 minutes' and now() + interval '31 minutes'
           from public.exam_attempts where id = (select id from t_att)), 'the deadline is set by the server');
select lives_ok($$ select public.save_exam_response((select id from t_att), 'd1000000-0000-0000-0000-000000000001',
  array['e1000000-0000-0000-0000-000000000011'::uuid], false) $$, 'an answer is saved');
select lives_ok($$ select public.save_exam_response((select id from t_att), 'd1000000-0000-0000-0000-000000000002',
  array['e1000000-0000-0000-0000-000000000022'::uuid], true) $$, 'a wrong answer is saved with a flag');
select throws_ok($$ select public.save_exam_response((select id from t_att), 'd1000000-0000-0000-0000-000000000002',
  array['e1000000-0000-0000-0000-000000000011'::uuid], false) $$, 'P0001', null, 'an answer from another question is refused');
select throws_ok($$ insert into public.exam_responses (attempt_id, question_id, selected_answer_ids, is_correct)
  values ((select id from t_att), 'd1000000-0000-0000-0000-000000000001', '{}', true) $$,
  '42501', null, 'a trainee cannot write responses or grades directly');
select throws_ok($$ update public.exam_attempts set score = 100 where id = (select id from t_att) $$,
  '42501', null, 'a trainee cannot change their score');
select lives_ok($$ select public.submit_exam_attempt((select id from t_att)) $$, 'the attempt is submitted');
select results_eq($$ select score, passed, status from public.exam_attempts where id = (select id from t_att) $$,
  $$ values (50.00::numeric(5,2), false, 'submitted') $$, 'graded on the server: one of two right is 50%, below the pass mark');
select is((select count(*)::int from public.attempt_review((select id from t_att)) where is_correct), 1,
  'the review shows which answers were right after submitting');

-- second attempt, left to run past its deadline
create temp table t_att2 (id uuid) on commit drop;
grant all on t_att2 to authenticated;
insert into t_att2 select public.start_exam_attempt('f1000000-0000-0000-0000-000000000001');
reset role;
update public.exam_attempts set deadline_at = now() - interval '1 minute' where id = (select id from t_att2);
select pg_temp.as_user('b2222222-2222-2222-2222-222222222222');
select results_eq($$ select attempts_used, best_score from public.my_exams() where exam_id = 'f1000000-0000-0000-0000-000000000001' $$,
  $$ values (2, 50.00::numeric) $$, 'my exams lists attempts and the best score');
select results_eq($$ select status, auto_submitted from public.exam_attempts where id = (select id from t_att2) $$,
  $$ values ('submitted', true) $$, 'an attempt past its deadline is submitted automatically');
select throws_ok($$ select public.start_exam_attempt('f1000000-0000-0000-0000-000000000001') $$,
  'P0001', null, 'no third attempt when the exam allows two');

-- exam without review
create temp table t_att3 (id uuid) on commit drop;
grant all on t_att3 to authenticated;
insert into t_att3 select public.start_exam_attempt('f1000000-0000-0000-0000-000000000003');
select public.submit_exam_attempt((select id from t_att3));
select throws_ok($$ select * from public.attempt_review((select id from t_att3)) $$, '42501', null,
  'no answer review when the exam does not allow it');

-- an attempt left open with nobody looking is closed by the minute job
create temp table t_att4 (id uuid) on commit drop;
grant all on t_att4 to authenticated;
insert into t_att4 select public.start_exam_attempt('f1000000-0000-0000-0000-000000000003');
reset role;
update public.exam_attempts set deadline_at = now() - interval '1 minute' where id = (select id from t_att4);
select is(private.close_all_expired_attempts(), 1, 'the minute job closes one expired attempt');
select results_eq($$ select status, auto_submitted from public.exam_attempts where id = (select id from t_att4) $$,
  $$ values ('submitted', true) $$, 'and grades it as submitted automatically');

-- someone else's attempt
select pg_temp.as_user('b4444444-4444-4444-4444-444444444444');
select throws_ok($$ select * from public.attempt_questions((select id from t_att)) $$, '42501', null,
  'another user cannot open the attempt');

select * from finish();
rollback;
