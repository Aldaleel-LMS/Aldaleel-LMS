-- Course training files: only managers write; only trainees with course access read.
begin;

-- This file tests other rules; who may edit content is covered by 530_trainer_only_content.
do $$ declare p record; begin
  for p in select schemaname, tablename, policyname from pg_policies where policyname like '%: trainer only %' loop
    execute format('drop policy %I on %I.%I', p.policyname, p.schemaname, p.tablename);
  end loop;
end $$;
select plan(17);

insert into auth.users (id, email) values
  ('a1111111-1111-1111-1111-111111111111', 'cf-admin@test.local'),
  ('a2222222-2222-2222-2222-222222222222', 'cf-confirmed@test.local'),
  ('a3333333-3333-3333-3333-333333333333', 'cf-pending@test.local'),
  ('a4444444-4444-4444-4444-444444444444', 'cf-stranger@test.local'),
  ('a5555555-5555-5555-5555-555555555555', 'cf-registrar@test.local');
insert into public.user_roles (user_id, role_code) values
  ('a1111111-1111-1111-1111-111111111111', 'admin'),
  ('a5555555-5555-5555-5555-555555555555', 'registrar');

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

select pg_temp.as_user('a1111111-1111-1111-1111-111111111111');
insert into public.programs (id, slug, title_ar, title_en, status) values
  ('b0000000-0000-0000-0000-0000000000f1', 'cf-prog', 'برنامج', 'Program', 'published');
insert into public.courses (id, program_id, slug, title_ar, title_en, status) values
  ('c0000000-0000-0000-0000-0000000000f1', 'b0000000-0000-0000-0000-0000000000f1', 'cf-course', 'دورة', 'Course', 'published'),
  ('c0000000-0000-0000-0000-0000000000f2', 'b0000000-0000-0000-0000-0000000000f1', 'cf-other', 'أخرى', 'Other', 'published');
insert into public.course_groups (id, course_id, code, capacity, status) values
  ('f0000000-0000-0000-0000-0000000000f1', 'c0000000-0000-0000-0000-0000000000f1', 'CF-G1', 10, 'open');
insert into public.enrollments (user_id, group_id, status) values
  ('a2222222-2222-2222-2222-222222222222', 'f0000000-0000-0000-0000-0000000000f1', 'confirmed'),
  ('a3333333-3333-3333-3333-333333333333', 'f0000000-0000-0000-0000-0000000000f1', 'pending');

reset role;
insert into public.issued_certificates (enrollment_id, type, verification_code, holder_name_en, course_title_ar, course_title_en)
  select id, 'completion', 'ABCDEFGH23456789', 'Trainee', 'دورة', 'Course'
  from public.enrollments where user_id = 'a2222222-2222-2222-2222-222222222222';
select pg_temp.as_user('a1111111-1111-1111-1111-111111111111');

select lives_ok($$
  insert into public.course_files (id, course_id, kind, title_en, storage_path, file_name, mime_type, size_bytes)
  values ('d0000000-0000-0000-0000-0000000000f1', 'c0000000-0000-0000-0000-0000000000f1', 'document', 'Slides',
          'c0000000-0000-0000-0000-0000000000f1/d0000000-0000-0000-0000-0000000000f1.pdf',
          'slides.pdf', 'application/pdf', 1000) $$,
  'an admin adds a PDF document');
select lives_ok($$
  insert into public.course_files (id, course_id, kind, title_ar, storage_path, file_name, mime_type, size_bytes)
  values ('d0000000-0000-0000-0000-0000000000f2', 'c0000000-0000-0000-0000-0000000000f1', 'video', 'فيديو',
          'c0000000-0000-0000-0000-0000000000f1/d0000000-0000-0000-0000-0000000000f2.mp4',
          'lesson.mp4', 'video/mp4', 2000) $$,
  'an admin adds a video');
select throws_ok($$
  insert into public.course_files (id, course_id, kind, title_en, storage_path, file_name, mime_type, size_bytes)
  values ('d0000000-0000-0000-0000-0000000000f3', 'c0000000-0000-0000-0000-0000000000f1', 'document', 'Deck',
          'c0000000-0000-0000-0000-0000000000f1/d0000000-0000-0000-0000-0000000000f3.pptx',
          'deck.pptx', 'application/vnd.ms-powerpoint', 1000) $$,
  '23514', null, 'a PowerPoint file is refused (PDF only)');
select throws_ok($$
  insert into public.course_files (id, course_id, kind, title_en, storage_path, file_name, mime_type, size_bytes)
  values ('d0000000-0000-0000-0000-0000000000f4', 'c0000000-0000-0000-0000-0000000000f1', 'document', 'Big',
          'c0000000-0000-0000-0000-0000000000f1/d0000000-0000-0000-0000-0000000000f4.pdf',
          'big.pdf', 'application/pdf', 52428801) $$,
  '23514', null, 'a file over 50 MB is refused');
select throws_ok($$
  insert into public.course_files (id, course_id, kind, title_en, storage_path, file_name, mime_type, size_bytes)
  values ('d0000000-0000-0000-0000-0000000000f5', 'c0000000-0000-0000-0000-0000000000f1', 'document', 'Elsewhere',
          'c0000000-0000-0000-0000-0000000000f2/d0000000-0000-0000-0000-0000000000f5.pdf',
          'x.pdf', 'application/pdf', 1000) $$,
  '23514', null, 'the storage path must sit in the course''s own folder');

select is((select count(*)::int from public.course_files), 2, 'an admin reads every file');

-- trainee with a confirmed enrollment
select pg_temp.as_user('a2222222-2222-2222-2222-222222222222');
select is((select count(*)::int from public.course_files), 2, 'a confirmed trainee reads their course''s files');
select throws_ok($$ insert into public.course_files (course_id, kind, title_en, storage_path, file_name, mime_type, size_bytes)
  values ('c0000000-0000-0000-0000-0000000000f1', 'document', 'X',
          'c0000000-0000-0000-0000-0000000000f1/e0000000-0000-0000-0000-0000000000f1.pdf', 'x.pdf', 'application/pdf', 10) $$,
  '42501', null, 'a trainee cannot add a file');
delete from public.course_files where id = 'd0000000-0000-0000-0000-0000000000f1';

-- pending trainee (registered, nothing paid yet)
select pg_temp.as_user('a3333333-3333-3333-3333-333333333333');
select is((select count(*)::int from public.course_files), 0, 'a pending (unpaid) trainee sees no file');

-- stranger and visitor
select pg_temp.as_user('a4444444-4444-4444-4444-444444444444');
select is((select count(*)::int from public.course_files), 0, 'a user with no enrollment sees no file');
select pg_temp.as_anon();
select throws_ok($$ select count(*) from public.course_files $$, '42501', null, 'a visitor has no access to the table');

-- the delete by the confirmed trainee did nothing
select pg_temp.as_user('a1111111-1111-1111-1111-111111111111');
select is((select count(*)::int from public.course_files), 2, 'a trainee cannot delete a file');

-- registrar: reads certificates for the trainee file, nothing else about the files
select pg_temp.as_user('a5555555-5555-5555-5555-555555555555');
select is((select count(*)::int from public.issued_certificates), 1, 'the registrar reads a trainee''s certificates');
select is((select count(*)::int from public.course_files), 0, 'the registrar has no access to the training files');
select pg_temp.as_user('a4444444-4444-4444-4444-444444444444');
select is((select count(*)::int from public.issued_certificates), 0, 'a stranger reads no certificate');
select pg_temp.as_user('a1111111-1111-1111-1111-111111111111');

-- storage path helper
select is(private.course_file_course('c0000000-0000-0000-0000-0000000000f1/x.pdf'),
  'c0000000-0000-0000-0000-0000000000f1'::uuid, 'the course comes from the first folder');
select is(private.course_file_course('../etc/passwd'), null, 'a malformed name matches no course');

select * from finish();
rollback;
