-- Only the course's trainer changes its content; the administration reads it.
begin;
select plan(8);

create function pg_temp.as_user(p uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', p, 'role', 'authenticated')::text, true);
end $$;
grant execute on all functions in schema pg_temp to anon, authenticated;

insert into auth.users (id, email) values
  ('e1000000-5300-0000-0000-000000000001', 'admin530@test.local'),
  ('e1000000-5300-0000-0000-000000000002', 'trainer530@test.local');
insert into public.user_roles (user_id, role_code) values
  ('e1000000-5300-0000-0000-000000000001', 'admin'),
  ('e1000000-5300-0000-0000-000000000002', 'trainer');
insert into public.programs (id, slug, title_ar, title_en, status) values
  ('e3000000-5300-0000-0000-000000000001', 'to-prog', 'برنامج', 'Program', 'published');
insert into public.courses (id, program_id, slug, title_ar, title_en, status) values
  ('e4000000-5300-0000-0000-000000000001', 'e3000000-5300-0000-0000-000000000001', 'to-course', 'دورة', 'Course', 'draft');
insert into public.course_modules (id, course_id, title_ar, title_en, sort_order) values
  ('e7000000-5300-0000-0000-000000000001', 'e4000000-5300-0000-0000-000000000001', 'وحدة', 'Unit', 1);

select pg_temp.as_user('e1000000-5300-0000-0000-000000000001');
select is((select count(*)::int from public.course_modules where course_id = 'e4000000-5300-0000-0000-000000000001'), 1,
  'the admin reads the content');
select throws_ok($$ insert into public.course_modules (course_id, title_ar, title_en, sort_order) values
  ('e4000000-5300-0000-0000-000000000001', 'وحدة', 'Unit', 2) $$, '42501', null, 'the admin cannot add to it');
update public.course_modules set title_en = 'Changed' where id = 'e7000000-5300-0000-0000-000000000001';
select is((select title_en from public.course_modules where id = 'e7000000-5300-0000-0000-000000000001'), 'Unit',
  'or change it');
select throws_ok($$ select public.set_course_published('e4000000-5300-0000-0000-000000000001', true) $$, '42501', null,
  'publishing from the panel is the trainer''s');
select lives_ok($$ update public.courses set trainer_id = 'e1000000-5300-0000-0000-000000000002'
  where id = 'e4000000-5300-0000-0000-000000000001' $$, 'the admin assigns the course');

select pg_temp.as_user('e1000000-5300-0000-0000-000000000002');
select lives_ok($$ insert into public.course_modules (course_id, title_ar, title_en, sort_order) values
  ('e4000000-5300-0000-0000-000000000001', 'وحدة', 'Unit', 2) $$, 'the assigned trainer adds content');
select lives_ok($$ select public.set_course_published('e4000000-5300-0000-0000-000000000001', true) $$, 'and publishes');
select is((select status from public.courses where id = 'e4000000-5300-0000-0000-000000000001'), 'published', 'it is live');

select * from finish();
rollback;
