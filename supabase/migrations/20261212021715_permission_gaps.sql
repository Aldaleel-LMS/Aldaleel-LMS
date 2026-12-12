-- =============================================================================
-- Permission gaps from the 2026-12-11 audit. Additive: policies are altered in
-- place, functions replaced, column grants narrowed. No data is changed or removed.
--
--   1. Trainers no longer read enrollments rows directly, so staff_note and
--      amount_due_lyd (and the enrollment_balances view built on them) stay with
--      staff and the registrar. Trainers keep their rosters and exam results
--      through trainer_group_roster() / trainer_group_exam_results().
--   2. Exam attempts, their questions and responses: a trainer reads only the
--      attempts of trainees enrolled in a group they teach, also for course-wide
--      exams (group_id null).
--   3. teaches_exam / has_course_access now require groups.teach, like
--      teaches_group already did: a trainer whose role is removed but who is
--      still listed in group_trainers loses access.
--   4. Visitors and signed-in users can no longer select the organization
--      columns of course_groups (organization_name/type/email, where present).
--   5. admin_list_users is no longer open to payments.review (the registrar
--      has its own RPCs; nothing in the app used this path).
--   6. trainer_contacts is created if it is still missing (same definition as
--      migration 20261210000000).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Enrollments: trainers read their trainees only through the roster RPCs
-- -----------------------------------------------------------------------------
alter policy "enrollments: read" on public.enrollments
  using (user_id = (select auth.uid())
         or (select private.has_permission('groups.manage'))
         or (select private.has_permission('payments.review')));

-- -----------------------------------------------------------------------------
-- 2 + 3. Exams: trainer access follows groups.teach and the trainee's group
-- -----------------------------------------------------------------------------
create or replace function private.teaches_exam(p_exam_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.has_permission('groups.teach') and exists (
    select 1 from public.exams x
    join public.course_groups g on g.course_id = x.course_id and (x.group_id is null or g.id = x.group_id)
    join public.group_trainers t on t.group_id = g.id
    where x.id = p_exam_id and t.trainer_id = (select auth.uid())
  );
$$;

-- The caller teaches a group that this trainee is (or was) actively enrolled in,
-- and the exam belongs to that group or is course-wide for its course.
create or replace function private.teaches_trainee_exam(p_exam_id uuid, p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.has_permission('groups.teach') and exists (
    select 1 from public.exams x
    join public.course_groups g on g.course_id = x.course_id and (x.group_id is null or g.id = x.group_id)
    join public.group_trainers t on t.group_id = g.id and t.trainer_id = (select auth.uid())
    join public.enrollments e on e.group_id = g.id and e.user_id = p_user_id
                             and e.status in ('confirmed', 'completed')
    where x.id = p_exam_id
  );
$$;

create or replace function private.teaches_attempt(p_attempt_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
    select private.teaches_trainee_exam(a.exam_id, a.user_id)
    from public.exam_attempts a where a.id = p_attempt_id
  ), false);
$$;

revoke all on function private.teaches_trainee_exam(uuid, uuid), private.teaches_attempt(uuid) from public;
grant execute on function private.teaches_trainee_exam(uuid, uuid), private.teaches_attempt(uuid)
  to authenticated, service_role;

alter policy "exam_attempts: read" on public.exam_attempts
  using (user_id = (select auth.uid())
         or (select private.has_permission('exams.manage'))
         or private.teaches_trainee_exam(exam_id, user_id));
alter policy "exam_attempt_questions: staff read" on public.exam_attempt_questions
  using ((select private.has_permission('exams.manage')) or private.teaches_attempt(attempt_id));
alter policy "exam_responses: staff read" on public.exam_responses
  using ((select private.has_permission('exams.manage')) or private.teaches_attempt(attempt_id));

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
    or (private.has_permission('groups.teach') and exists (
      select 1 from public.group_trainers t join public.course_groups g on g.id = t.group_id
      where g.course_id = p_course_id and t.trainer_id = (select auth.uid())
    ))
    or private.has_permission('catalog.manage')
  );
$$;

-- -----------------------------------------------------------------------------
-- 4. course_groups: every column but the organization contact is selectable.
-- The organization columns exist only on databases that ran the group-audience
-- change, so the column list is read from the catalog. A column added to
-- course_groups later needs its own select grant.
-- -----------------------------------------------------------------------------
do $$
declare
  v_hidden constant text[] := array['organization_name', 'organization_type', 'organization_email'];
  v_cols text;
  v_col text;
begin
  select string_agg(quote_ident(column_name), ', ' order by ordinal_position) into v_cols
  from information_schema.columns
  where table_schema = 'public' and table_name = 'course_groups' and column_name <> all (v_hidden);

  revoke select on public.course_groups from anon, authenticated;
  foreach v_col in array v_hidden loop
    if exists (select 1 from information_schema.columns
               where table_schema = 'public' and table_name = 'course_groups' and column_name = v_col) then
      execute format('revoke select (%I) on public.course_groups from anon, authenticated', v_col);
    end if;
  end loop;
  execute format('grant select (%s) on public.course_groups to anon, authenticated', v_cols);
end $$;

-- -----------------------------------------------------------------------------
-- 5. admin_list_users: user managers and group managers only
-- -----------------------------------------------------------------------------
create or replace function public.admin_list_users(p_search text default null, p_limit integer default 50, p_offset integer default 0)
returns table (
  id uuid, email text, full_name_ar text, full_name_en text, phone text,
  is_active boolean, roles text[], created_at timestamptz, total bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not (private.has_permission('users.manage') or private.has_permission('groups.manage')) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  return query
  with matched as (
    select p.id, u.email::text as email, p.full_name_ar, p.full_name_en, p.phone, p.is_active, p.created_at
    from public.profiles p join auth.users u on u.id = p.id
    where p_search is null or p_search = ''
       or u.email ilike '%' || p_search || '%'
       or p.full_name_ar ilike '%' || p_search || '%'
       or p.full_name_en ilike '%' || p_search || '%'
       or p.phone ilike '%' || p_search || '%'
  )
  select m.id, m.email, m.full_name_ar, m.full_name_en, m.phone, m.is_active,
         coalesce((select array_agg(ur.role_code order by ur.role_code) from public.user_roles ur where ur.user_id = m.id), '{}'),
         m.created_at, count(*) over ()
  from matched m
  order by m.created_at desc
  limit least(greatest(p_limit, 1), 200) offset greatest(p_offset, 0);
end;
$$;
revoke all on function public.admin_list_users(text, integer, integer) from public;
grant execute on function public.admin_list_users(text, integer, integer) to authenticated;

-- -----------------------------------------------------------------------------
-- 6. trainer_contacts (admin only), if the earlier migration never ran
-- -----------------------------------------------------------------------------
create table if not exists public.trainer_contacts (
  trainer_id  uuid primary key references public.trainer_profiles (id) on delete cascade,
  phone       text check (phone ~ '^\+?[0-9 ]{7,20}$'),
  email       text check (char_length(email) <= 254 and email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create or replace trigger trainer_contacts_updated_at before update on public.trainer_contacts
  for each row execute function private.set_updated_at();
create or replace trigger trainer_contacts_audit after insert or update or delete on public.trainer_contacts
  for each row execute function private.audit_row('trainer_id');

alter table public.trainer_contacts enable row level security;
do $$
begin
  if not exists (select 1 from pg_policies
                 where schemaname = 'public' and tablename = 'trainer_contacts'
                   and policyname = 'trainer_contacts: admin manages') then
    create policy "trainer_contacts: admin manages" on public.trainer_contacts
      for all to authenticated
      using ((select private.has_role('admin')))
      with check ((select private.has_role('admin')));
  end if;
end $$;

revoke all on public.trainer_contacts from anon, authenticated;
grant select, insert, update, delete on public.trainer_contacts to authenticated;
