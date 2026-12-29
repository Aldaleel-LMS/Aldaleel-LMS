-- A trainer sees a certificate only after the administration sends it, and only for their group.
begin;
select plan(11);

create function pg_temp.as_user(p uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', p, 'role', 'authenticated')::text, true);
end $$;
grant execute on all functions in schema pg_temp to anon, authenticated;

insert into auth.users (id, email) values
  ('d1000000-5200-0000-0000-000000000001', 'admin520@test.local'),
  ('d1000000-5200-0000-0000-000000000002', 'trainer520@test.local'),
  ('d1000000-5200-0000-0000-000000000003', 'other520@test.local'),
  ('d1000000-5200-0000-0000-000000000004', 'trainee520@test.local');
insert into public.user_roles (user_id, role_code) values
  ('d1000000-5200-0000-0000-000000000001', 'admin'),
  ('d1000000-5200-0000-0000-000000000002', 'trainer'),
  ('d1000000-5200-0000-0000-000000000003', 'trainer');
update public.profiles set full_name_en = 'Test Trainee' where id = 'd1000000-5200-0000-0000-000000000004';
insert into public.programs (id, slug, title_ar, title_en, status) values
  ('d3000000-5200-0000-0000-000000000001', 'st-prog', 'برنامج', 'Program', 'published');
insert into public.courses (id, program_id, slug, title_ar, title_en, status) values
  ('d4000000-5200-0000-0000-000000000001', 'd3000000-5200-0000-0000-000000000001', 'st-course', 'دورة', 'Course', 'published');
insert into public.course_groups (id, course_id, code, capacity) values
  ('d5000000-5200-0000-0000-000000000001', 'd4000000-5200-0000-0000-000000000001', 'ST-G-01', 10),
  ('d5000000-5200-0000-0000-000000000002', 'd4000000-5200-0000-0000-000000000001', 'ST-G-02', 10);
insert into public.group_trainers (group_id, trainer_id) values
  ('d5000000-5200-0000-0000-000000000001', 'd1000000-5200-0000-0000-000000000002');
insert into public.enrollments (id, user_id, group_id, status) values
  ('d6000000-5200-0000-0000-000000000001', 'd1000000-5200-0000-0000-000000000004', 'd5000000-5200-0000-0000-000000000001', 'confirmed');
insert into public.issued_certificates (id, enrollment_id, type, verification_code, holder_name_en, course_title_ar, course_title_en) values
  ('d7000000-5200-0000-0000-000000000001', 'd6000000-5200-0000-0000-000000000001', 'completion', 'ABCDEFGHJKMN5222', 'Test Trainee', 'دورة', 'Course');

select pg_temp.as_user('d1000000-5200-0000-0000-000000000002');
select is((select count(*)::int from public.issued_certificates), 0, 'nothing before it is sent');
select throws_ok($$ select public.send_certificate_to_trainer('d7000000-5200-0000-0000-000000000001') $$, '42501', null,
  'a trainer cannot send certificates');
select throws_ok($$ select public.send_group_to_trainer('d5000000-5200-0000-0000-000000000001') $$, '42501', null,
  'a trainer cannot send groups');

select pg_temp.as_user('d1000000-5200-0000-0000-000000000001');
select lives_ok($$ select public.send_group_to_trainer('d5000000-5200-0000-0000-000000000001') $$, 'the admin sends a group');
select throws_ok($$ select public.send_group_to_trainer('d5000000-5200-0000-0000-000000000002') $$, 'P0001', null,
  'not a group without a trainer');
select lives_ok($$ select public.send_certificate_to_trainer('d7000000-5200-0000-0000-000000000001') $$, 'the admin sends a certificate');

select pg_temp.as_user('d1000000-5200-0000-0000-000000000002');
select is((select count(*)::int from public.issued_certificates), 1, 'the group trainer now sees it');
select is(public.trainer_inbox() #>> '{groups,0,members,0,name_en}', 'Test Trainee', 'with the group and its names');
select is((select count(*)::int from public.sent_certificate_course('d7000000-5200-0000-0000-000000000001')), 1,
  'and the course of the certificate');

select pg_temp.as_user('d1000000-5200-0000-0000-000000000003');
select is((select count(*)::int from public.issued_certificates), 0, 'another trainer does not');
select is(jsonb_array_length(public.trainer_inbox() -> 'groups'), 0, 'nor the group');

select * from finish();
rollback;
