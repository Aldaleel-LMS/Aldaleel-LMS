-- A trainer manages the content of their own courses only.
begin;
select plan(10);

create function pg_temp.as_user(p uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', p, 'role', 'authenticated')::text, true);
end $$;
grant execute on all functions in schema pg_temp to anon, authenticated;

insert into auth.users (id, email) values
  ('c1000000-5100-0000-0000-000000000001', 'presenter@test.local');
insert into public.user_roles (user_id, role_code) values
  ('c1000000-5100-0000-0000-000000000001', 'trainer');
insert into public.programs (id, slug, title_ar, title_en, status) values
  ('c3000000-5100-0000-0000-000000000001', 'tc-prog', 'برنامج', 'Program', 'published');
insert into public.courses (id, program_id, slug, title_ar, title_en, status) values
  ('c4000000-5100-0000-0000-000000000001', 'c3000000-5100-0000-0000-000000000001', 'tc-mine', 'دورتي', 'Mine', 'draft'),
  ('c4000000-5100-0000-0000-000000000002', 'c3000000-5100-0000-0000-000000000001', 'tc-other', 'أخرى', 'Other', 'draft');
insert into public.course_groups (id, course_id, code, capacity) values
  ('c5000000-5100-0000-0000-000000000001', 'c4000000-5100-0000-0000-000000000001', 'TC-G-01', 10);
insert into public.group_trainers (group_id, trainer_id) values
  ('c5000000-5100-0000-0000-000000000001', 'c1000000-5100-0000-0000-000000000001');

select pg_temp.as_user('c1000000-5100-0000-0000-000000000001');
select is((select count(*)::int from public.courses where id::text like 'c4000000-5100%'), 1, 'sees their draft course only');
select lives_ok($$ insert into public.course_modules (id, course_id, title_ar, title_en, sort_order) values
  ('c7000000-5100-0000-0000-000000000001', 'c4000000-5100-0000-0000-000000000001', 'وحدة', 'Unit', 1) $$, 'adds a unit');
select lives_ok($$ insert into public.lessons (id, module_id, title_ar, title_en, type, sort_order, is_hidden) values
  ('c8000000-5100-0000-0000-000000000001', 'c7000000-5100-0000-0000-000000000001', 'درس', 'Lesson', 'video', 1, true) $$, 'adds a hidden lesson');
select is((select count(*)::int from public.lessons where module_id = 'c7000000-5100-0000-0000-000000000001'), 1,
  'and still sees it');
select throws_ok($$ insert into public.course_modules (course_id, title_ar, title_en, sort_order) values
  ('c4000000-5100-0000-0000-000000000002', 'وحدة', 'Unit', 1) $$, '42501', null, 'not in another course');
select lives_ok($$ insert into public.question_bank (id, course_id, stem_en, status) values
  ('c9000000-5100-0000-0000-000000000001', 'c4000000-5100-0000-0000-000000000001', 'Q', 'draft') $$, 'writes a question');
select lives_ok($$ insert into public.question_answers (question_id, label_en, is_correct, sort_order) values
  ('c9000000-5100-0000-0000-000000000001', 'A', true, 1),
  ('c9000000-5100-0000-0000-000000000001', 'B', false, 2) $$, 'with its answers');
select lives_ok($$ update public.question_bank set status = 'approved' where id = 'c9000000-5100-0000-0000-000000000001' $$,
  'and approves it');
select throws_ok($$ insert into public.question_bank (course_id, stem_en, status) values
  ('c4000000-5100-0000-0000-000000000002', 'Q', 'approved') $$, '42501', null, 'cannot approve in another course bank');
select throws_ok($$ insert into public.course_groups (course_id, code, capacity) values
  ('c4000000-5100-0000-0000-000000000001', 'TC-G-02', 10) $$, '42501', null, 'groups stay with the administration');

select * from finish();
rollback;
