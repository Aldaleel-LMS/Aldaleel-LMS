-- A group goes to a trainer of its course; a certificate reaches the trainee through that trainer.
begin;
select plan(15);

create function pg_temp.as_user(p uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', p, 'role', 'authenticated')::text, true);
end $$;
grant execute on all functions in schema pg_temp to anon, authenticated;

insert into auth.users (id, email) values
  ('e1000000-5500-0000-0000-000000000001', 'admin550@test.local'),
  ('e1000000-5500-0000-0000-000000000002', 'trainer550@test.local'),
  ('e1000000-5500-0000-0000-000000000003', 'other550@test.local'),
  ('e1000000-5500-0000-0000-000000000004', 'trainee550@test.local');
insert into public.user_roles (user_id, role_code) values
  ('e1000000-5500-0000-0000-000000000001', 'admin'),
  ('e1000000-5500-0000-0000-000000000002', 'trainer'),
  ('e1000000-5500-0000-0000-000000000003', 'trainer');
insert into public.programs (id, slug, title_ar, title_en, status) values
  ('e3000000-5500-0000-0000-000000000001', 'gd-prog', 'برنامج', 'Program', 'published');
insert into public.courses (id, program_id, slug, title_ar, title_en, status, code) values
  ('e4000000-5500-0000-0000-000000000001', 'e3000000-5500-0000-0000-000000000001', 'gd-course', 'دورة', 'Course', 'published', 'GDT');
insert into public.course_trainers (course_id, trainer_id) values
  ('e4000000-5500-0000-0000-000000000001', 'e1000000-5500-0000-0000-000000000002');
insert into public.course_groups (id, course_id, code, starts_on, status, capacity) values
  ('e5000000-5500-0000-0000-000000000001', 'e4000000-5500-0000-0000-000000000001', 'GD-1', current_date, 'open', 10);
insert into public.enrollments (id, user_id, group_id, status) values
  ('e6000000-5500-0000-0000-000000000001', 'e1000000-5500-0000-0000-000000000004', 'e5000000-5500-0000-0000-000000000001', 'confirmed');

select pg_temp.as_user('e1000000-5500-0000-0000-000000000001');
select throws_ok($$ select public.assign_group_trainer('e5000000-5500-0000-0000-000000000001', 'e1000000-5500-0000-0000-000000000003') $$,
  'P0001', null, 'only a trainer of the course takes the group');
select lives_ok($$ select public.assign_group_trainer('e5000000-5500-0000-0000-000000000001', 'e1000000-5500-0000-0000-000000000002') $$,
  'the admin gives the group to its trainer');
select lives_ok($$ select public.send_group_to_trainer('e5000000-5500-0000-0000-000000000001') $$, 'and sends it');

reset role;
insert into public.issued_certificates (id, enrollment_id, type, verification_code, holder_name_ar, holder_name_en, course_title_ar, course_title_en, sent_to_trainer_at)
values ('e8000000-5500-0000-0000-000000000001', 'e6000000-5500-0000-0000-000000000001', 'completion',
  'GDTEST2345678923', 'متدرب', 'Trainee', 'دورة', 'Course', now());

select pg_temp.as_user('e1000000-5500-0000-0000-000000000004');
select is((select count(*)::int from public.issued_certificates where id = 'e8000000-5500-0000-0000-000000000001'), 0,
  'the trainee waits for the trainer');
select throws_ok($$ select public.send_certificate_to_trainee('e8000000-5500-0000-0000-000000000001') $$, '42501', null,
  'and cannot take it themselves');

select pg_temp.as_user('e1000000-5500-0000-0000-000000000002');
select lives_ok($$ select public.send_certificate_to_trainee('e8000000-5500-0000-0000-000000000001') $$, 'the trainer sends it');

select pg_temp.as_user('e1000000-5500-0000-0000-000000000004');
select is((select count(*)::int from public.issued_certificates where id = 'e8000000-5500-0000-0000-000000000001'), 1,
  'now the trainee has it');

-- The trainer adds what was sent to their course.
select pg_temp.as_user('e1000000-5500-0000-0000-000000000003');
select throws_ok($$ select public.accept_group('e5000000-5500-0000-0000-000000000001') $$, '42501', null,
  'another trainer cannot take the group');
select pg_temp.as_user('e1000000-5500-0000-0000-000000000002');
select is(public.trainer_inbox() #>> '{groups,0,pending}', 'true', 'a sent group waits');
select lives_ok($$ select public.accept_group('e5000000-5500-0000-0000-000000000001') $$, 'its trainer adds it');
select is(public.trainer_inbox() #>> '{groups,0,pending}', 'false', 'and it is in the course');
select lives_ok($$ select public.accept_certificate('e8000000-5500-0000-0000-000000000001') $$, 'and the certificate');
select is(public.trainer_inbox() #>> '{certificates,0,pending}', 'false', 'which is in the course too');

-- Both arrivals were announced to the trainer. (A certificate inserted already sent is not an arrival.)
select is((select count(*)::int from public.notifications where kind = 'group_sent'), 1, 'told of the group');
reset role;
update public.issued_certificates set sent_to_trainer_at = now() + interval '1 second'
where id = 'e8000000-5500-0000-0000-000000000001';
select pg_temp.as_user('e1000000-5500-0000-0000-000000000002');
select is((select count(*)::int from public.notifications where kind = 'certificate_sent'), 1, 'and of the certificate');

select * from finish();
rollback;
