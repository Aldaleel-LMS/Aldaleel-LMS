-- A course file is either an uploaded file or a link.
begin;
select plan(3);

insert into public.programs (id, slug, title_ar, title_en, status) values
  ('b3000000-4000-0000-0000-000000000001', 'cl-prog', 'برنامج', 'Program', 'published');
insert into public.courses (id, program_id, slug, title_ar, title_en, status) values
  ('b4000000-4000-0000-0000-000000000001', 'b3000000-4000-0000-0000-000000000001', 'cl-course', 'دورة', 'Course', 'published');

select lives_ok($$insert into public.course_files (course_id, kind, title_ar, url) values
  ('b4000000-4000-0000-0000-000000000001', 'document', 'رابط', 'https://example.com/a.pdf')$$, 'a link is accepted');
select throws_ok($$insert into public.course_files (course_id, kind, title_ar) values
  ('b4000000-4000-0000-0000-000000000001', 'document', 'فارغ')$$, '23514', null, 'neither file nor link is not');
select throws_ok($$insert into public.course_files (course_id, kind, title_ar, url) values
  ('b4000000-4000-0000-0000-000000000001', 'document', 'غير آمن', 'http://example.com')$$, '23514', null, 'only https links');

select * from finish();
rollback;
