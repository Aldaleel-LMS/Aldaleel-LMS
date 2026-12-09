-- The owner removed certification tracks and categories from the system and fixed
-- the five courses' titles and order (2026-12-09). What is dropped is copied first
-- into the private "backup" schema (not exposed through the API).

-- 1) The five courses: titles and display order.
update public.courses c
set title_ar = v.title_ar, title_en = v.title_en, sort_order = v.sort_order
from (values
  ('pmp-preparation', 'التحضير لشهادة إدارة المشاريع الاحترافية PMP', 'PMP Exam Preparation', 1),
  ('pmi-rmp-preparation', 'التحضير لشهادة إدارة المخاطر PMI-RMP', 'PMI-RMP Exam Preparation', 2),
  ('pmi-acp-preparation', 'التحضير لشهادة الادارة الرشيقة PMI-ACP', 'PMI-ACP Exam Preparation', 3),
  ('capm-preparation', 'التحضير لشهادة CAPM', 'CAPM Exam Preparation', 4),
  ('microsoft-project', 'التخطيط للمشروع بإستخدام Microsoft Project', 'Project Planning with Microsoft Project', 5)
) as v (slug, title_ar, title_en, sort_order)
where c.slug = v.slug;

-- 2) Backups.
create schema if not exists backup;
revoke all on schema backup from public, anon, authenticated;

create table backup.professional_certifications_20261210 as
  select * from public.professional_certifications;
create table backup.program_categories_20261210 as
  select * from public.program_categories;
create table backup.course_links_20261210 as
  select id, slug, certification_code, category_id from public.courses
  where certification_code is not null or category_id is not null;
create table backup.program_links_20261210 as
  select id, slug, certification_code, category_id from public.programs
  where certification_code is not null or category_id is not null;
create table backup.question_certifications_20261210 as
  select id, certification_code from public.question_bank where certification_code is not null;

-- 3) Drop the columns, then the tables (no CASCADE: anything still depending fails loudly).
alter table public.courses drop column certification_code, drop column category_id;
alter table public.programs drop column certification_code, drop column category_id;
alter table public.question_bank drop column certification_code;

drop table public.professional_certifications;
drop table public.program_categories;
