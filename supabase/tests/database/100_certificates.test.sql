-- Certificates and public verification (migration 0011).
begin;
select plan(30);

insert into auth.users (id, email) values
  ('c1000000-0000-0000-0000-000000000001', 'c-admin@test.local'),
  ('c1000000-0000-0000-0000-000000000002', 'c-student@test.local'),
  ('c1000000-0000-0000-0000-000000000003', 'c-pending@test.local'),
  ('c1000000-0000-0000-0000-000000000004', 'c-noname@test.local'),
  ('c1000000-0000-0000-0000-000000000005', 'c-trainer@test.local'),
  ('c1000000-0000-0000-0000-000000000006', 'c-other@test.local'),
  ('c1000000-0000-0000-0000-000000000007', 'c-rules@test.local');
insert into public.user_roles (user_id, role_code) values
  ('c1000000-0000-0000-0000-000000000001', 'admin'),
  ('c1000000-0000-0000-0000-000000000005', 'trainer');
update public.profiles set full_name_ar = 'متدرب أول', full_name_en = 'First Trainee'
  where id = 'c1000000-0000-0000-0000-000000000002';
update public.profiles set full_name_en = 'Pending Person' where id = 'c1000000-0000-0000-0000-000000000003';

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

select pg_temp.as_user('c1000000-0000-0000-0000-000000000001');
insert into public.programs (id, slug, title_ar, title_en, status) values
  ('c2000000-0000-0000-0000-0000000000c1', 'c-prog', 'برنامج', 'Program', 'published');
insert into public.courses (id, program_id, slug, title_ar, title_en, status, duration_hours) values
  ('c3000000-0000-0000-0000-0000000000c1', 'c2000000-0000-0000-0000-0000000000c1', 'c-course', 'إدارة المشاريع', 'Project Management', 'published', 35);
insert into public.course_groups (id, course_id, code, capacity, status) values
  ('c4000000-0000-0000-0000-0000000000c1', 'c3000000-0000-0000-0000-0000000000c1', 'C-G1', 10, 'open');
insert into public.enrollments (id, user_id, group_id, status) values
  ('c5000000-0000-0000-0000-000000000001', 'c1000000-0000-0000-0000-000000000002', 'c4000000-0000-0000-0000-0000000000c1', 'confirmed'),
  ('c5000000-0000-0000-0000-000000000002', 'c1000000-0000-0000-0000-000000000003', 'c4000000-0000-0000-0000-0000000000c1', 'pending'),
  ('c5000000-0000-0000-0000-000000000003', 'c1000000-0000-0000-0000-000000000004', 'c4000000-0000-0000-0000-0000000000c1', 'completed');
insert into public.group_trainers (group_id, trainer_id) values
  ('c4000000-0000-0000-0000-0000000000c1', 'c1000000-0000-0000-0000-000000000005');
update public.profiles set full_name_en = 'Rules Trainee' where id = 'c1000000-0000-0000-0000-000000000007';
insert into public.enrollments (id, user_id, group_id, status) values
  ('c5000000-0000-0000-0000-000000000007', 'c1000000-0000-0000-0000-000000000007', 'c4000000-0000-0000-0000-0000000000c1', 'confirmed');

-- Completion rules fixture: one lesson, one published final exam. Trainees 2 and 4 finished both.
select set_config('role', 'postgres', true);
select set_config('request.jwt.claims', '', true);
insert into public.course_modules (id, course_id, title_ar, title_en, sort_order) values
  ('c6000000-0000-0000-0000-0000000000c1', 'c3000000-0000-0000-0000-0000000000c1', 'وحدة', 'Module', 1);
insert into public.lessons (id, module_id, title_ar, title_en, type, sort_order) values
  ('c7000000-0000-0000-0000-0000000000c1', 'c6000000-0000-0000-0000-0000000000c1', 'درس', 'Lesson', 'text', 1);
insert into public.exams (id, course_id, title_ar, title_en, type, status, question_count, duration_min, pass_score) values
  ('c8000000-0000-0000-0000-0000000000c1', 'c3000000-0000-0000-0000-0000000000c1', 'نهائي', 'Final', 'final', 'published', 1, 30, 70);
insert into public.lesson_progress (user_id, lesson_id, completed_at) values
  ('c1000000-0000-0000-0000-000000000002', 'c7000000-0000-0000-0000-0000000000c1', now()),
  ('c1000000-0000-0000-0000-000000000004', 'c7000000-0000-0000-0000-0000000000c1', now());
insert into public.exam_attempts (exam_id, user_id, attempt_no, submitted_at, score, passed, status) values
  ('c8000000-0000-0000-0000-0000000000c1', 'c1000000-0000-0000-0000-000000000002', 1, now(), 85, true, 'submitted'),
  ('c8000000-0000-0000-0000-0000000000c1', 'c1000000-0000-0000-0000-000000000004', 1, now(), 70, true, 'submitted');
select pg_temp.as_user('c1000000-0000-0000-0000-000000000001');

-- ---------------------------------------------------------------- issuing
select throws_ok($$ insert into public.issued_certificates (enrollment_id, type, verification_code, holder_name_en, course_title_ar, course_title_en)
  values ('c5000000-0000-0000-0000-000000000001', 'completion', 'ABCDEFGHJKLMNPQR', 'x', 'x', 'x') $$,
  '42501', null, 'not even an admin writes certificates directly');
select lives_ok($$ select public.issue_certificate('c5000000-0000-0000-0000-000000000001', 'completion') $$,
  'staff issue a completion certificate');
select is((select holder_name_en from public.issued_certificates where enrollment_id = 'c5000000-0000-0000-0000-000000000001'),
  'First Trainee', 'the holder''s name is copied from the profile');
select is((select course_title_ar from public.issued_certificates where enrollment_id = 'c5000000-0000-0000-0000-000000000001'),
  'إدارة المشاريع', 'the course title is copied at issue time');
select is((select duration_hours from public.issued_certificates where enrollment_id = 'c5000000-0000-0000-0000-000000000001'),
  35, 'the course hours are copied at issue time');
select is((select issued_by from public.issued_certificates where enrollment_id = 'c5000000-0000-0000-0000-000000000001'),
  'c1000000-0000-0000-0000-000000000001'::uuid, 'the issuer is recorded');
select matches((select verification_code from public.issued_certificates where enrollment_id = 'c5000000-0000-0000-0000-000000000001'),
  '^[A-HJ-NP-Z2-9]{16}$', 'the verification code is 16 unambiguous characters');
select throws_ok($$ select public.issue_certificate('c5000000-0000-0000-0000-000000000001', 'completion') $$,
  'P0001', null, 'a second valid certificate of the same type is refused');
select lives_ok($$ select public.issue_certificate('c5000000-0000-0000-0000-000000000001', 'attendance') $$,
  'an attendance certificate can be issued alongside');
select throws_ok($$ select public.issue_certificate('c5000000-0000-0000-0000-000000000002', 'completion') $$,
  'P0001', null, 'a pending registration cannot receive a certificate');
select throws_ok($$ select public.issue_certificate('c5000000-0000-0000-0000-000000000003', 'completion') $$,
  'P0001', null, 'a certificate needs the holder''s name');
select lives_ok($$ select public.issue_certificate('c5000000-0000-0000-0000-000000000003', 'completion', null, 'Typed By Staff') $$,
  'staff can type the name when the profile has none');
select isnt((select count(distinct verification_code)::int from public.issued_certificates), 1, 'codes differ');

-- completion rules: lessons completed and the final exam passed with at least 70%
select throws_ok($$ select public.issue_certificate('c5000000-0000-0000-0000-000000000007', 'completion') $$,
  'P0001', 'The trainee has not completed all lessons of the course', 'no certificate before the lessons are completed');
select lives_ok($$ select public.issue_certificate('c5000000-0000-0000-0000-000000000007', 'attendance') $$,
  'the completion rules do not apply to an attendance certificate');
select set_config('role', 'postgres', true);
select set_config('request.jwt.claims', '', true);
insert into public.lesson_progress (user_id, lesson_id, completed_at)
  values ('c1000000-0000-0000-0000-000000000007', 'c7000000-0000-0000-0000-0000000000c1', now());
insert into public.exam_attempts (exam_id, user_id, attempt_no, submitted_at, score, passed, status)
  values ('c8000000-0000-0000-0000-0000000000c1', 'c1000000-0000-0000-0000-000000000007', 1, now(), 60, false, 'submitted');
select pg_temp.as_user('c1000000-0000-0000-0000-000000000001');
select throws_ok($$ select public.issue_certificate('c5000000-0000-0000-0000-000000000007', 'completion') $$,
  'P0001', 'The trainee has not passed the final exam with at least 70 percent', 'no certificate with a failing final exam score');
select set_config('role', 'postgres', true);
select set_config('request.jwt.claims', '', true);
insert into public.exam_attempts (exam_id, user_id, attempt_no, submitted_at, score, passed, status)
  values ('c8000000-0000-0000-0000-0000000000c1', 'c1000000-0000-0000-0000-000000000007', 2, now(), 75, true, 'submitted');
select pg_temp.as_user('c1000000-0000-0000-0000-000000000001');
select lives_ok($$ select public.issue_certificate('c5000000-0000-0000-0000-000000000007', 'completion') $$,
  'a completion certificate is issued once lessons are done and the final exam is passed');

-- ---------------------------------------------------------------- others cannot issue
select pg_temp.as_user('c1000000-0000-0000-0000-000000000005');
select throws_ok($$ select public.issue_certificate('c5000000-0000-0000-0000-000000000001', 'completion') $$,
  '42501', null, 'a trainer cannot issue certificates');
select is((select count(*)::int from public.issued_certificates), 0, 'a trainer cannot read certificates');
select pg_temp.as_user('c1000000-0000-0000-0000-000000000002');
select throws_ok($$ select public.issue_certificate('c5000000-0000-0000-0000-000000000001', 'completion') $$,
  '42501', null, 'a trainee cannot issue certificates');
select is((select count(*)::int from public.issued_certificates), 2, 'a trainee reads their own certificates');
select is((select count(*)::int from public.notifications
  where user_id = 'c1000000-0000-0000-0000-000000000002' and kind = 'certificate_issued'), 2,
  'the holder is notified of each certificate');
select throws_ok($$ update public.issued_certificates set holder_name_en = 'Someone Else' $$,
  '42501', null, 'a trainee cannot edit a certificate');
select pg_temp.as_user('c1000000-0000-0000-0000-000000000006');
select is((select count(*)::int from public.issued_certificates), 0, 'another user sees no certificates');

-- ---------------------------------------------------------------- public verification
select pg_temp.as_anon();
select throws_ok($$ select * from public.issued_certificates $$, '42501', null, 'visitors cannot list certificates');
select pg_temp.as_user('c1000000-0000-0000-0000-000000000001');
create temp table code as
  select verification_code as v from public.issued_certificates
  where enrollment_id = 'c5000000-0000-0000-0000-000000000001' and type = 'completion';
grant select on code to anon;
select pg_temp.as_anon();
select is((select holder_name_en from public.verify_certificate(lower((select v from code)))), 'First Trainee',
  'a visitor verifies a code, ignoring case');
select is((select count(*)::int from public.verify_certificate('NOPE-NOPE-NOPE-NOPE')), 0, 'an unknown code finds nothing');

-- ---------------------------------------------------------------- revoking
select pg_temp.as_user('c1000000-0000-0000-0000-000000000001');
select throws_ok($$ select public.revoke_certificate((select id from public.issued_certificates
  where enrollment_id = 'c5000000-0000-0000-0000-000000000001' and type = 'completion'), '  ') $$,
  'P0001', null, 'revoking needs a reason');
select lives_ok($$ select public.revoke_certificate((select id from public.issued_certificates
  where enrollment_id = 'c5000000-0000-0000-0000-000000000001' and type = 'completion'), 'Issued by mistake') $$,
  'staff revoke a certificate with a reason');
select pg_temp.as_anon();
select isnt((select revoked_at from public.verify_certificate((select substr(v, 1, 4) || '-' || substr(v, 5) from code))), null,
  'a revoked certificate shows as revoked, with its date, on the public check');

select * from finish();
rollback;
