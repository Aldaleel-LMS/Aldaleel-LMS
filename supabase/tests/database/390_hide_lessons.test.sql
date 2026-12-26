-- A hidden lesson leaves the public outline and free preview.
begin;
select plan(4);

insert into public.programs (id, slug, title_ar, title_en, status) values
  ('b3000000-3900-0000-0000-000000000001', 'hl-prog', 'برنامج', 'Program', 'published');
insert into public.courses (id, program_id, slug, title_ar, title_en, status) values
  ('b4000000-3900-0000-0000-000000000001', 'b3000000-3900-0000-0000-000000000001', 'hl-course', 'دورة', 'Course', 'published');
insert into public.course_modules (id, course_id, title_ar, title_en, sort_order) values
  ('b7000000-3900-0000-0000-000000000001', 'b4000000-3900-0000-0000-000000000001', 'وحدة', 'Unit', 1);
insert into public.lessons (id, module_id, title_ar, title_en, type, is_free_preview, sort_order) values
  ('b8000000-3900-0000-0000-000000000001', 'b7000000-3900-0000-0000-000000000001', 'درس', 'Lesson', 'video', true, 1);

set local role anon;
select is((select count(*)::int from public.lessons where module_id = 'b7000000-3900-0000-0000-000000000001'), 1,
  'a published free lesson is readable');
reset role;
update public.lessons set is_hidden = true where id = 'b8000000-3900-0000-0000-000000000001';
set local role anon;
select is((select count(*)::int from public.lessons where module_id = 'b7000000-3900-0000-0000-000000000001'), 0,
  'a hidden lesson is not');
select is((select count(lesson_id)::int from public.course_outline('b4000000-3900-0000-0000-000000000001')), 0,
  'the outline leaves it out');
select is((select count(*)::int from public.course_outline('b4000000-3900-0000-0000-000000000001')), 1,
  'and keeps the unit');

select * from finish();
rollback;
