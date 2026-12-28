-- Course certificate rules: turning them off, automatic issue, and who may change them.
begin;
select plan(6);

insert into auth.users (id, email) values
  ('e1111111-4600-1111-1111-111111111111', 'cd-admin@test.local'),
  ('e2222222-4600-2222-2222-222222222222', 'cd-trainee@test.local');
insert into public.user_roles (user_id, role_code) values ('e1111111-4600-1111-1111-111111111111', 'admin');
update public.profiles set full_name_en = 'Design Trainee' where id = 'e2222222-4600-2222-2222-222222222222';
insert into public.programs (id, slug, title_ar, title_en, status) values
  ('e3000000-4600-0000-0000-000000000001', 'cd-prog', 'برنامج', 'Program', 'published');
insert into public.courses (id, program_id, slug, title_ar, title_en, status, code) values
  ('e4000000-4600-0000-0000-000000000001', 'e3000000-4600-0000-0000-000000000001', 'cd-one', 'أ', 'One', 'published', 'QQC');
insert into public.course_groups (id, course_id, code, capacity, status) values
  ('e5000000-4600-0000-0000-000000000001', 'e4000000-4600-0000-0000-000000000001', 'CD-G1', 10, 'open');
insert into public.enrollments (id, user_id, group_id, status) values
  ('e6000000-4600-0000-0000-000000000001', 'e2222222-4600-2222-2222-222222222222', 'e5000000-4600-0000-0000-000000000001', 'confirmed');
insert into public.course_modules (id, course_id, title_ar, title_en, sort_order) values
  ('e7000000-4600-0000-0000-000000000001', 'e4000000-4600-0000-0000-000000000001', 'و', 'M', 1);
insert into public.lessons (id, module_id, title_ar, title_en, type, sort_order) values
  ('e8000000-4600-0000-0000-000000000001', 'e7000000-4600-0000-0000-000000000001', 'د', 'L', 'text', 1);
insert into public.exams (id, course_id, title_ar, title_en, type, status, question_count, duration_min, pass_score) values
  ('e9000000-4600-0000-0000-000000000001', 'e4000000-4600-0000-0000-000000000001', 'ن', 'Final', 'final', 'published', 1, 30, 70);
insert into public.certificate_designs (course_id, enabled, auto_issue) values
  ('e4000000-4600-0000-0000-000000000001', false, true);

set local role authenticated;
set local request.jwt.claims = '{"sub":"e1111111-4600-1111-1111-111111111111","role":"authenticated"}';
select throws_ok($$select public.issue_certificate('e6000000-4600-0000-0000-000000000001', 'attendance')$$,
  'P0001', 'Certificates are turned off for this course', 'a course can turn certificates off');
update public.certificate_designs set enabled = true where course_id = 'e4000000-4600-0000-0000-000000000001';
select is((select count(*)::int from public.certificate_eligible() where course_en = 'One'), 1, 'eligible as soon as registered');

reset role;
insert into public.lesson_progress (user_id, lesson_id, completed_at) values
  ('e2222222-4600-2222-2222-222222222222', 'e8000000-4600-0000-0000-000000000001', now());
select is((select count(*)::int from public.issued_certificates where enrollment_id = 'e6000000-4600-0000-0000-000000000001'), 0,
  'the final exam is still missing');
insert into public.exam_attempts (exam_id, user_id, attempt_no, submitted_at, score, passed, status) values
  ('e9000000-4600-0000-0000-000000000001', 'e2222222-4600-2222-2222-222222222222', 1, now(), 90, true, 'submitted');
select is((select count(*)::int from public.issued_certificates where enrollment_id = 'e6000000-4600-0000-0000-000000000001'), 1,
  'it issues on its own once the requirements are met');

set local role authenticated;
set local request.jwt.claims = '{"sub":"e2222222-4600-2222-2222-222222222222","role":"authenticated"}';
update public.certificate_designs set show_verification = false;
select is((select show_verification from public.certificate_designs
            where course_id = 'e4000000-4600-0000-0000-000000000001'), true, 'a trainee cannot change the settings');
select throws_ok($$select * from public.certificate_eligible()$$, '42501', null, 'nor see who is eligible');

select * from finish();
rollback;
