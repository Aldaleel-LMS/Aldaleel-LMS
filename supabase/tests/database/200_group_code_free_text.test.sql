-- Group codes accept any text, but stay required and unique.
begin;
select plan(3);

insert into public.programs (id, slug, title_ar, title_en, status) values
  ('b2000000-0000-0000-0000-000000000001', 'gc-prog', 'برنامج', 'Program', 'published');
insert into public.courses (id, program_id, slug, title_ar, title_en, status) values
  ('c2000000-0000-0000-0000-000000000001', 'b2000000-0000-0000-0000-000000000001', 'gc-course', 'دورة', 'Course', 'published');

select lives_ok(
  $$ insert into public.course_groups (course_id, code, capacity, status) values
       ('c2000000-0000-0000-0000-000000000001', 'MicroSoft -1', 10, 'draft'),
       ('c2000000-0000-0000-0000-000000000001', 'مجموعة PMP / 1', 10, 'draft') $$,
  'any text is a valid group code'
);
select throws_ok(
  $$ insert into public.course_groups (course_id, code, capacity, status) values
       ('c2000000-0000-0000-0000-000000000001', 'MicroSoft -1', 10, 'draft') $$,
  '23505', null, 'group codes stay unique'
);
select throws_ok(
  $$ insert into public.course_groups (course_id, code, capacity, status) values
       ('c2000000-0000-0000-0000-000000000001', null, 10, 'draft') $$,
  '23502', null, 'group codes stay required'
);

select * from finish();
rollback;
