-- A lesson can be hidden: only course managers see it until it is published again.
alter table public.lessons add column is_hidden boolean not null default false;

create policy "lessons: hidden only for managers" on public.lessons
  as restrictive for select to anon, authenticated
  using (not is_hidden or (select private.has_permission('catalog.manage')));

-- A hidden lesson's files and links are hidden with it.
create policy "lesson_resources: follow a visible lesson" on public.lesson_resources
  as restrictive for select to authenticated
  using (exists (select 1 from public.lessons l where l.id = lesson_id));

-- The public outline runs past row level security, so it filters here too.
create or replace function public.course_outline(p_course_id uuid)
returns table (
  module_id uuid, module_title_ar text, module_title_en text, module_order integer,
  lesson_id uuid, lesson_title_ar text, lesson_title_en text, lesson_type text,
  duration_min integer, is_free_preview boolean, lesson_order integer
)
language sql
stable
security definer
set search_path = ''
as $$
  select m.id, m.title_ar, m.title_en, m.sort_order,
         l.id, l.title_ar, l.title_en, l.type, l.duration_min, l.is_free_preview, l.sort_order
  from public.course_modules m
  left join public.lessons l on l.module_id = m.id and not l.is_hidden
  where m.course_id = p_course_id
    and private.is_course_public(p_course_id)
  order by m.sort_order, l.sort_order;
$$;
