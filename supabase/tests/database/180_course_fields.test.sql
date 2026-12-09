-- Fields moved from programs onto courses; a published course is public on its own.
begin;
select plan(7);

select has_column('public', 'courses', 'category_id', 'courses has category_id');
select has_column('public', 'courses', 'certification_code', 'courses has certification_code');
select has_column('public', 'courses', 'audience_ar', 'courses has audience_ar');
select has_column('public', 'courses', 'level', 'courses has level');

insert into auth.users (id, email) values ('f1111111-1111-1111-1111-111111111111', 'cf-admin@test.local');
insert into public.user_roles (user_id, role_code) values ('f1111111-1111-1111-1111-111111111111', 'admin');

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

select pg_temp.as_user('f1111111-1111-1111-1111-111111111111');
insert into public.programs (id, slug, title_ar, title_en, status) values
  ('f2000000-0000-0000-0000-000000000001', 'cf-prog', 'برنامج', 'Program', 'draft');
insert into public.courses (id, program_id, slug, title_ar, title_en, status, certification_code, level) values
  ('f3000000-0000-0000-0000-000000000001', 'f2000000-0000-0000-0000-000000000001', 'cf-course', 'دورة', 'Course', 'published', 'PMP', 'advanced');

select throws_ok($$ update public.courses set level = 'expert' where slug = 'cf-course' $$,
  '23514', null, 'level accepts only the three levels');

select pg_temp.as_anon();
select results_eq($$ select certification_code from public.courses where slug = 'cf-course' $$,
  array['PMP'], 'a published course in a draft program is public, with its certification');
select is(private.is_course_public('f3000000-0000-0000-0000-000000000001'), true,
  'is_course_public ignores the program status');

select * from finish();
rollback;
