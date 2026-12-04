-- =============================================================================
-- 0006 · Learning: course content for enrolled trainees, lesson progress (phase 4)
-- A trainee with a confirmed or completed enrollment in any group of a course
-- reads that course's modules, lessons and resources and records progress.
-- Everyone else sees only titles (course_outline) and free-preview lessons.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Access helpers
-- -----------------------------------------------------------------------------
create or replace function private.has_course_access(p_course_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (select auth.uid()) is not null and (
    exists (
      select 1 from public.enrollments e join public.course_groups g on g.id = e.group_id
      where g.course_id = p_course_id and e.user_id = (select auth.uid())
        and e.status in ('confirmed', 'completed')
    )
    or exists (
      select 1 from public.group_trainers t join public.course_groups g on g.id = t.group_id
      where g.course_id = p_course_id and t.trainer_id = (select auth.uid())
    )
    or private.has_permission('catalog.manage')
  );
$$;

create or replace function private.lesson_course(p_lesson_id uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select m.course_id from public.lessons l join public.course_modules m on m.id = l.module_id
  where l.id = p_lesson_id;
$$;

create or replace function private.module_course(p_module_id uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select m.course_id from public.course_modules m where m.id = p_module_id;
$$;

revoke all on function private.has_course_access(uuid), private.lesson_course(uuid),
                       private.module_course(uuid) from public;
grant execute on function private.has_course_access(uuid), private.lesson_course(uuid),
                          private.module_course(uuid) to anon, authenticated, service_role;

-- -----------------------------------------------------------------------------
-- Read access for enrolled trainees and the course's trainers
-- (added beside the existing manager and free-preview policies)
-- -----------------------------------------------------------------------------
create policy "modules: enrolled read" on public.course_modules
  for select to authenticated using (private.has_course_access(course_id));

create policy "lessons: enrolled read" on public.lessons
  for select to authenticated using (private.has_course_access(private.module_course(module_id)));

create policy "lesson_resources: enrolled read" on public.lesson_resources
  for select to authenticated using (private.has_course_access(private.lesson_course(lesson_id)));

-- -----------------------------------------------------------------------------
-- Progress
-- -----------------------------------------------------------------------------
create table public.lesson_progress (
  user_id            uuid not null references public.profiles (id) on delete cascade,
  lesson_id          uuid not null references public.lessons (id) on delete cascade,
  completed_at       timestamptz,
  last_position_sec  integer check (last_position_sec between 0 and 86400),
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  primary key (user_id, lesson_id)
);
create index lesson_progress_lesson_idx on public.lesson_progress (lesson_id);

create trigger lesson_progress_set_updated_at before update on public.lesson_progress
  for each row execute function private.set_updated_at();

alter table public.lesson_progress enable row level security;

create policy "lesson_progress: own read" on public.lesson_progress
  for select to authenticated
  using (user_id = (select auth.uid()) or (select private.has_permission('groups.manage')));
create policy "lesson_progress: own insert" on public.lesson_progress
  for insert to authenticated
  with check (user_id = (select auth.uid()) and private.has_course_access(private.lesson_course(lesson_id)));
create policy "lesson_progress: own update" on public.lesson_progress
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and private.has_course_access(private.lesson_course(lesson_id)));

revoke all on public.lesson_progress from anon, authenticated;
grant select on public.lesson_progress to authenticated;
grant insert (user_id, lesson_id, completed_at, last_position_sec) on public.lesson_progress to authenticated;
grant update (completed_at, last_position_sec) on public.lesson_progress to authenticated;

-- Progress per course for the signed-in user: lessons in the course and lessons completed.
create or replace function public.my_course_progress(p_course_ids uuid[])
returns table (course_id uuid, total integer, completed integer)
language sql
stable
security definer
set search_path = ''
as $$
  select m.course_id, count(l.id)::int,
         count(p.completed_at)::int
  from public.course_modules m
  join public.lessons l on l.module_id = m.id
  left join public.lesson_progress p on p.lesson_id = l.id and p.user_id = (select auth.uid())
  where m.course_id = any (p_course_ids) and private.has_course_access(m.course_id)
  group by m.course_id;
$$;
revoke all on function public.my_course_progress(uuid[]) from public;
grant execute on function public.my_course_progress(uuid[]) to authenticated;
