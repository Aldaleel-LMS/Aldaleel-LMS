-- Group codes are free text, required and unique.
begin;
select plan(4);

insert into public.programs (id, slug, title_ar, title_en, status) values
  ('a7000000-0000-0000-0000-000000000001', 'gc-prog', 'برنامج', 'Program', 'published');
insert into public.courses (id, program_id, slug, title_ar, title_en, status) values
  ('a7100000-0000-0000-0000-000000000001', 'a7000000-0000-0000-0000-000000000001', 'gc-course', 'دورة', 'Course', 'published');

select lives_ok($$
  insert into public.course_groups (course_id, code, capacity, status) values
    ('a7100000-0000-0000-0000-000000000001', 'Ald.01', 10, 'open'),
    ('a7100000-0000-0000-0000-000000000001', 'مجموعة ١', 10, 'open'),
    ('a7100000-0000-0000-0000-000000000001', 'A', 10, 'open')
$$, 'any code is accepted: dots, spaces, Arabic, one character');

select throws_ok($$
  insert into public.course_groups (course_id, code, capacity, status) values
    ('a7100000-0000-0000-0000-000000000001', '   ', 10, 'open')
$$, '23514', null, 'a blank code is refused');

select throws_ok($$
  insert into public.course_groups (course_id, code, capacity, status) values
    ('a7100000-0000-0000-0000-000000000001', 'Ald.01', 10, 'open')
$$, '23505', null, 'codes stay unique');

select is((select count(*)::int from pg_constraint
  where conrelid = 'public.course_groups'::regclass and conname = 'course_groups_code_check'),
  0, 'the old code pattern check is gone');

select * from finish();
rollback;
