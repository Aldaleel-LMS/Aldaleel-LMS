-- Two trainers of one course each keep their own content.
begin;
select plan(9);

create function pg_temp.as_user(p uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', p, 'role', 'authenticated')::text, true);
end $$;
grant execute on all functions in schema pg_temp to anon, authenticated;

insert into auth.users (id, email) values
  ('e1000000-5400-0000-0000-000000000001', 'admin540@test.local'),
  ('e1000000-5400-0000-0000-000000000002', 'first540@test.local'),
  ('e1000000-5400-0000-0000-000000000003', 'second540@test.local'),
  ('e1000000-5400-0000-0000-000000000004', 'trainee540@test.local');
insert into public.user_roles (user_id, role_code) values
  ('e1000000-5400-0000-0000-000000000001', 'admin'),
  ('e1000000-5400-0000-0000-000000000002', 'trainer'),
  ('e1000000-5400-0000-0000-000000000003', 'trainer');
insert into public.programs (id, slug, title_ar, title_en, status) values
  ('e3000000-5400-0000-0000-000000000001', 'own-prog', 'برنامج', 'Program', 'published');
insert into public.courses (id, program_id, slug, title_ar, title_en, status) values
  ('e4000000-5400-0000-0000-000000000001', 'e3000000-5400-0000-0000-000000000001', 'own-course', 'دورة', 'Course', 'published');

select pg_temp.as_user('e1000000-5400-0000-0000-000000000001');
select lives_ok($$ insert into public.course_trainers (course_id, trainer_id) values
  ('e4000000-5400-0000-0000-000000000001', 'e1000000-5400-0000-0000-000000000002'),
  ('e4000000-5400-0000-0000-000000000001', 'e1000000-5400-0000-0000-000000000003') $$, 'the admin gives the course to two trainers');

select pg_temp.as_user('e1000000-5400-0000-0000-000000000002');
select lives_ok($$ insert into public.course_modules (course_id, title_ar, title_en, sort_order) values
  ('e4000000-5400-0000-0000-000000000001', 'وحدة', 'First', 1) $$, 'the first trainer adds a unit');
select throws_ok($$ insert into public.course_trainers (course_id, trainer_id) values
  ('e4000000-5400-0000-0000-000000000001', 'e1000000-5400-0000-0000-000000000004') $$, '42501', null, 'a trainer assigns nobody');

select pg_temp.as_user('e1000000-5400-0000-0000-000000000003');
select is((select count(*)::int from public.course_modules where course_id = 'e4000000-5400-0000-0000-000000000001'), 0,
  'the second trainer does not see it');
select lives_ok($$ insert into public.course_modules (course_id, title_ar, title_en, sort_order) values
  ('e4000000-5400-0000-0000-000000000001', 'وحدة', 'Second', 1) $$, 'and numbers their own without a clash');
delete from public.course_modules where title_en = 'First';

reset role;
select is((select count(*)::int from public.course_modules where course_id = 'e4000000-5400-0000-0000-000000000001'), 2,
  'both units remain');
insert into public.course_groups (id, course_id, code, starts_on, status, capacity) values
  ('e5000000-5400-0000-0000-000000000001', 'e4000000-5400-0000-0000-000000000001', 'OWN-1', current_date, 'open', 10);
insert into public.group_trainers (group_id, trainer_id) values
  ('e5000000-5400-0000-0000-000000000001', 'e1000000-5400-0000-0000-000000000003');
insert into public.enrollments (user_id, group_id, status) values
  ('e1000000-5400-0000-0000-000000000004', 'e5000000-5400-0000-0000-000000000001', 'confirmed');

select pg_temp.as_user('e1000000-5400-0000-0000-000000000004');
select results_eq($$ select title_en from public.course_modules
  where course_id = 'e4000000-5400-0000-0000-000000000001' $$, $$ values ('Second') $$, 'the trainee reads their trainer''s unit');
select results_eq($$ select distinct module_title_en from public.course_outline('e4000000-5400-0000-0000-000000000001') $$,
  $$ values ('Second') $$, 'and the outline shows the same');

select pg_temp.as_user('e1000000-5400-0000-0000-000000000001');
select is((select count(*)::int from public.course_modules where course_id = 'e4000000-5400-0000-0000-000000000001'), 2,
  'the administration sees both');

select * from finish();
rollback;
