-- Programs, pathways and certification tracks leave the admin panel (2026-12-09).
-- The fields that only programs held move onto the course itself:
-- category, PMI certification, audience and level. Nothing is dropped here:
-- programs stays in place (courses.program_id is still required) until the
-- owner decides on a separate cleanup.
alter table public.courses
  add column category_id uuid references public.program_categories (id) on delete set null,
  add column certification_code text references public.professional_certifications (code)
    on update cascade on delete set null,
  add column audience_ar text,
  add column audience_en text,
  add column level text check (level in ('beginner', 'intermediate', 'advanced'));

create index courses_category_id_idx on public.courses (category_id);
create index courses_certification_code_idx on public.courses (certification_code);

comment on column public.courses.category_id is 'Catalog category (moved from programs).';
comment on column public.courses.certification_code is 'PMI certification this course prepares for (moved from programs).';

-- Backfill from each course's program.
update public.courses c
set category_id = coalesce(c.category_id, p.category_id),
    certification_code = coalesce(c.certification_code, p.certification_code),
    audience_ar = coalesce(c.audience_ar, p.audience_ar),
    audience_en = coalesce(c.audience_en, p.audience_en),
    level = coalesce(c.level, p.level)
from public.programs p
where p.id = c.program_id;

-- The exam-prep courses name their certification in their slug.
update public.courses c
set certification_code = m.code
from (values
  ('pmp-preparation', 'PMP'),
  ('capm-preparation', 'CAPM'),
  ('pmi-rmp-preparation', 'PMI-RMP'),
  ('pmi-acp-preparation', 'PMI-ACP')
) as m (slug, code)
where c.slug = m.slug
  and c.certification_code is null
  and exists (select 1 from public.professional_certifications pc where pc.code = m.code);

-- A course is public when it is published; programs no longer gate it
-- (nobody can publish a program once its admin pages are gone).
create or replace function private.is_course_public(p_course_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.courses c
    where c.id = p_course_id and c.status = 'published'
  );
$$;
