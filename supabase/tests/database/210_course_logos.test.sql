-- Course logos: a nullable path in the course-logos bucket, shape-checked.
begin;
select plan(4);

select has_column('public', 'courses', 'logo_path', 'courses has logo_path');
select col_is_null('public', 'courses', 'logo_path', 'logo_path is optional');

insert into public.programs (id, slug, title_ar, title_en, status) values
  ('a2100000-0000-0000-0000-000000000001', 'cl-prog', 'برنامج', 'Program', 'draft');
insert into public.courses (id, program_id, slug, title_ar, title_en, status) values
  ('a2100000-0000-0000-0000-000000000002', 'a2100000-0000-0000-0000-000000000001', 'cl-course', 'دورة', 'Course', 'draft');

select lives_ok(
  $$update public.courses set logo_path = 'a2100000-0000-0000-0000-000000000002/1765458000000.png'
    where id = 'a2100000-0000-0000-0000-000000000002'$$,
  'a path inside the course folder is accepted');

select throws_ok(
  $$update public.courses set logo_path = '../other/evil.png'
    where id = 'a2100000-0000-0000-0000-000000000002'$$,
  '23514', null, 'any other path is refused');

select * from finish();
rollback;
