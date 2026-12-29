-- Course content access and progress (migration 0006).
begin;

-- This file tests other rules; who may edit content is covered by 530_trainer_only_content.
do $$ declare p record; begin
  for p in select schemaname, tablename, policyname from pg_policies where policyname like '%: trainer only %' loop
    execute format('drop policy %I on %I.%I', p.policyname, p.schemaname, p.tablename);
  end loop;
end $$;
select plan(18);

insert into auth.users (id, email) values
  ('a1111111-1111-1111-1111-111111111111', 'l-admin@test.local'),
  ('a2222222-2222-2222-2222-222222222222', 'l-enrolled@test.local'),
  ('a3333333-3333-3333-3333-333333333333', 'l-pending@test.local'),
  ('a4444444-4444-4444-4444-444444444444', 'l-stranger@test.local'),
  ('a5555555-5555-5555-5555-555555555555', 'l-trainer@test.local');
insert into public.user_roles (user_id, role_code) values
  ('a1111111-1111-1111-1111-111111111111', 'admin'),
  ('a5555555-5555-5555-5555-555555555555', 'trainer');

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
  ('b0000000-0000-0000-0000-000000000001', 'l-prog', 'برنامج', 'Program', 'published');
insert into public.courses (id, program_id, slug, title_ar, title_en, status) values
  ('c0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000001', 'l-course', 'دورة', 'Course', 'published'),
  ('c0000000-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-000000000001', 'l-other', 'أخرى', 'Other', 'published');
insert into public.course_modules (id, course_id, title_ar, title_en, sort_order) values
  ('d0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001', 'وحدة', 'Module', 1),
  ('d0000000-0000-0000-0000-000000000002', 'c0000000-0000-0000-0000-000000000002', 'وحدة', 'Module', 1);
insert into public.lessons (id, module_id, title_ar, title_en, type, body_en, is_free_preview, sort_order) values
  ('e0000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000001', 'مجاني', 'Free', 'text', 'free', true, 1),
  ('e0000000-0000-0000-0000-000000000002', 'd0000000-0000-0000-0000-000000000001', 'مدفوع', 'Paid', 'text', 'paid body', false, 2),
  ('e0000000-0000-0000-0000-000000000003', 'd0000000-0000-0000-0000-000000000002', 'آخر', 'Other paid', 'text', 'other body', false, 1);
insert into public.lesson_resources (lesson_id, title_ar, title_en, kind, url) values
  ('e0000000-0000-0000-0000-000000000002', 'ملف', 'File', 'link', 'https://example.com/a.pdf');
insert into public.course_groups (id, course_id, code, capacity, status) values
  ('f0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001', 'L-G1', 10, 'open');
insert into public.enrollments (user_id, group_id, status) values
  ('a2222222-2222-2222-2222-222222222222', 'f0000000-0000-0000-0000-000000000001', 'confirmed'),
  ('a3333333-3333-3333-3333-333333333333', 'f0000000-0000-0000-0000-000000000001', 'pending');
insert into public.group_trainers (group_id, trainer_id) values
  ('f0000000-0000-0000-0000-000000000001', 'a5555555-5555-5555-5555-555555555555');

-- visitor
select pg_temp.as_anon();
select results_eq($$ select title_en from public.lessons $$, array['Free'], 'anon reads only free-preview lessons');

-- confirmed trainee
select pg_temp.as_user('a2222222-2222-2222-2222-222222222222');
select results_eq($$ select title_en from public.lessons order by sort_order $$, array['Free', 'Paid'],
  'a confirmed trainee reads every lesson of their course');
select is((select body_en from public.lessons where id = 'e0000000-0000-0000-0000-000000000002'), 'paid body',
  'a confirmed trainee reads a paid lesson body');
select is((select count(*)::int from public.lessons where id = 'e0000000-0000-0000-0000-000000000003'), 0,
  'but not lessons of another course');
select is((select count(*)::int from public.course_modules), 1, 'a confirmed trainee reads their course''s modules');
select is((select count(*)::int from public.lesson_resources), 1, 'a confirmed trainee reads their course''s resources');
select lives_ok($$ insert into public.lesson_progress (user_id, lesson_id, completed_at)
  values ('a2222222-2222-2222-2222-222222222222', 'e0000000-0000-0000-0000-000000000002', now()) $$,
  'a confirmed trainee records progress');
select throws_ok($$ insert into public.lesson_progress (user_id, lesson_id, completed_at)
  values ('a2222222-2222-2222-2222-222222222222', 'e0000000-0000-0000-0000-000000000003', now()) $$,
  '42501', null, 'progress on another course''s lesson is refused');
select throws_ok($$ insert into public.lesson_progress (user_id, lesson_id, completed_at)
  values ('a3333333-3333-3333-3333-333333333333', 'e0000000-0000-0000-0000-000000000002', now()) $$,
  '42501', null, 'progress for someone else is refused');
select results_eq($$ select total, completed from public.my_course_progress(array['c0000000-0000-0000-0000-000000000001'::uuid]) $$,
  $$ values (2, 1) $$, 'course progress counts lessons and completions');

-- pending trainee
select pg_temp.as_user('a3333333-3333-3333-3333-333333333333');
select results_eq($$ select title_en from public.lessons $$, array['Free'],
  'a trainee whose payment is pending sees only free previews');
select is((select count(*)::int from public.lesson_resources), 0, 'and no resources');
select throws_ok($$ insert into public.lesson_progress (user_id, lesson_id)
  values ('a3333333-3333-3333-3333-333333333333', 'e0000000-0000-0000-0000-000000000002') $$,
  '42501', null, 'and cannot record progress on a paid lesson');
select is((select count(*)::int from public.lesson_progress), 0, 'and cannot read others'' progress');

-- stranger
select pg_temp.as_user('a4444444-4444-4444-4444-444444444444');
select results_eq($$ select title_en from public.lessons $$, array['Free'], 'a signed-in stranger sees only free previews');
select is((select count(*) from public.my_course_progress(array['c0000000-0000-0000-0000-000000000001'::uuid])), 0::bigint,
  'a stranger gets no progress for a course they are not in');

-- trainer
select pg_temp.as_user('a5555555-5555-5555-5555-555555555555');
select is((select count(*)::int from public.lessons where module_id = 'd0000000-0000-0000-0000-000000000001'), 2,
  'the group''s trainer reads the course content');
select is((select count(*)::int from public.lessons where id = 'e0000000-0000-0000-0000-000000000003'), 0,
  'but not another course''s');

select * from finish();
rollback;
