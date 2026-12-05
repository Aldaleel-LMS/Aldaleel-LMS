begin;
select plan(11);

insert into auth.users (id, email) values
  ('e1000000-0000-0000-0000-000000000001', 't-admin@test.local'),
  ('e1000000-0000-0000-0000-000000000002', 't-student@test.local');
insert into public.user_roles (user_id, role_code) values
  ('e1000000-0000-0000-0000-000000000001', 'admin');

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

select pg_temp.as_user('e1000000-0000-0000-0000-000000000001');
insert into public.programs (id, slug, title_ar, title_en, status) values
  ('e2000000-0000-0000-0000-000000000001', 't-prog', 'برنامج', 'Program', 'published');
insert into public.courses (id, program_id, slug, title_ar, title_en, status) values
  ('e3000000-0000-0000-0000-000000000001', 'e2000000-0000-0000-0000-000000000001', 't-course', 'أ', 'A', 'published');
insert into public.course_groups (id, course_id, code, capacity, status) values
  ('e4000000-0000-0000-0000-000000000001', 'e3000000-0000-0000-0000-000000000001', 'T-A1', 10, 'open');
insert into public.enrollments (id, user_id, group_id, status) values
  ('e5000000-0000-0000-0000-000000000001', 'e1000000-0000-0000-0000-000000000002', 'e4000000-0000-0000-0000-000000000001', 'confirmed');
insert into public.trainer_profiles (name_ar, is_published) values ('منشور', true), ('مسودة', false);

select pg_temp.as_anon();
select is((select count(*)::int from public.trainer_profiles), 1, 'visitors see only published trainers');
select throws_ok($$ insert into public.trainer_profiles (name_ar) values ('x') $$, '42501', null, 'visitors cannot add trainers');

select pg_temp.as_user('e1000000-0000-0000-0000-000000000002');
select throws_ok($$ insert into public.trainer_profiles (name_ar) values ('x') $$, '42501', null, 'trainees cannot add trainers');
insert into public.course_ratings (enrollment_id, rating, comment) values
  ('e5000000-0000-0000-0000-000000000001', 5, 'Helpful');
select throws_ok($$ update public.course_ratings set approved_at = now() $$, '42501', null, 'trainees cannot approve');
select throws_ok($$ select public.set_testimonial_approval((select id from public.course_ratings), true) $$,
  '42501', null, 'only an admin approves');

select pg_temp.as_user('e1000000-0000-0000-0000-000000000001');
select throws_ok($$ select public.set_testimonial_approval((select id from public.course_ratings), true) $$,
  'P0001', null, 'no approval without consent');

select pg_temp.as_user('e1000000-0000-0000-0000-000000000002');
update public.course_ratings set publish_consent = true;
select pg_temp.as_anon();
select is_empty($$ select * from public.published_testimonials() $$, 'consent alone publishes nothing');

select pg_temp.as_user('e1000000-0000-0000-0000-000000000001');
select lives_ok($$ select public.set_testimonial_approval((select id from public.course_ratings), true) $$, 'admin approves');
select pg_temp.as_anon();
select is((select count(*)::int from public.published_testimonials()), 1, 'an approved testimonial is public');
select is((select coalesce(name_ar, name_en) from public.published_testimonials()), null, 'no name without permission');

select pg_temp.as_user('e1000000-0000-0000-0000-000000000002');
update public.course_ratings set comment = 'Edited';
select pg_temp.as_anon();
select is_empty($$ select * from public.published_testimonials() $$, 'an edit needs a new approval');

select * from finish();
rollback;
