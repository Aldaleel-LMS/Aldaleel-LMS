-- Course question banks (question_bank.course_id).
begin;

-- This file tests other rules; who may edit content is covered by 530_trainer_only_content.
do $$ declare p record; begin
  for p in select schemaname, tablename, policyname from pg_policies where policyname like '%: trainer only %' loop
    execute format('drop policy %I on %I.%I', p.policyname, p.schemaname, p.tablename);
  end loop;
end $$;
select plan(6);

insert into auth.users (id, email) values
  ('d1111111-1111-1111-1111-111111111111', 'qc-admin@test.local'),
  ('d5555555-5555-5555-5555-555555555555', 'qc-trainer@test.local');
insert into public.user_roles (user_id, role_code) values
  ('d1111111-1111-1111-1111-111111111111', 'admin'),
  ('d5555555-5555-5555-5555-555555555555', 'trainer');

create function pg_temp.as_user(p uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', p, 'role', 'authenticated')::text, true);
end $$;
grant execute on all functions in schema pg_temp to authenticated;

select has_column('public', 'question_bank', 'course_id', 'question_bank has course_id');
select col_is_null('public', 'question_bank', 'course_id', 'course_id is optional (shared bank)');

select pg_temp.as_user('d1111111-1111-1111-1111-111111111111');
insert into public.programs (id, slug, title_ar, title_en, status) values
  ('e1000000-0000-0000-0000-000000000001', 'qc-prog', 'برنامج', 'Program', 'published');
insert into public.courses (id, program_id, slug, title_ar, title_en, status) values
  ('e2000000-0000-0000-0000-000000000001', 'e1000000-0000-0000-0000-000000000001', 'qc-course', 'دورة', 'Course', 'published');

select lives_ok($$
  insert into public.question_bank (id, course_id, stem_ar, status)
  values ('e3000000-0000-0000-0000-000000000001', 'e2000000-0000-0000-0000-000000000001', 'سؤال', 'draft')
$$, 'an exam manager adds a question to a course bank');

select pg_temp.as_user('d5555555-5555-5555-5555-555555555555');
select lives_ok($$
  insert into public.question_bank (id, course_id, stem_ar, status)
  values ('e3000000-0000-0000-0000-000000000002', 'e2000000-0000-0000-0000-000000000001', 'مقترح', 'draft')
$$, 'a trainer proposes a draft in a course bank');

select pg_temp.as_user('d1111111-1111-1111-1111-111111111111');
select is(
  (select count(*)::int from public.question_bank where course_id = 'e2000000-0000-0000-0000-000000000001'),
  2, 'the course bank lists both questions');

reset role;
delete from public.courses where id = 'e2000000-0000-0000-0000-000000000001';
select is(
  (select course_id from public.question_bank where id = 'e3000000-0000-0000-0000-000000000001'),
  null, 'deleting a course moves its questions back to the shared bank');

select * from finish();
rollback;
