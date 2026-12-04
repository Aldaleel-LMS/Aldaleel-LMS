-- =============================================================================
-- 0010 · Trainer portal: attendance, group materials and trainer read models (phase 6)
--
-- Rules:
--   * A trainer works only with groups they are assigned to (group_trainers) and
--     holds groups.teach. Staff with groups.manage can do everything trainers do.
--   * Attendance is recorded per session and confirmed/completed enrollment. The
--     recorder and time are stamped by the database, never sent by the client.
--   * Trainers cannot change grades, attempts or enrollment status: they get no
--     new write rights on those tables. Trainee names reach trainers only through
--     the roster function, limited to their own groups.
--   * Materials are https links for now; nothing is seeded.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Tables
-- -----------------------------------------------------------------------------
create table public.attendance (
  id             uuid primary key default gen_random_uuid(),
  session_id     uuid not null references public.group_sessions (id) on delete cascade,
  enrollment_id  uuid not null references public.enrollments (id) on delete restrict,
  status         text not null check (status in ('present', 'absent', 'late', 'excused')),
  note           text check (char_length(note) <= 500),
  recorded_by    uuid references public.profiles (id) on delete set null default auth.uid(),
  recorded_at    timestamptz not null default now(),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  unique (session_id, enrollment_id)
);
create index attendance_enrollment_idx on public.attendance (enrollment_id);
create index attendance_recorded_by_idx on public.attendance (recorded_by);

create table public.group_materials (
  id              uuid primary key default gen_random_uuid(),
  group_id        uuid not null references public.course_groups (id) on delete cascade,
  title_ar        text not null check (char_length(title_ar) between 1 and 200),
  title_en        text not null check (char_length(title_en) between 1 and 200),
  description_ar  text check (char_length(description_ar) <= 1000),
  description_en  text check (char_length(description_en) <= 1000),
  url             text not null check (url ~ '^https://' and char_length(url) <= 1000),
  is_visible      boolean not null default true,
  created_by      uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index group_materials_group_idx on public.group_materials (group_id, created_at desc);
create index group_materials_created_by_idx on public.group_materials (created_by);

-- -----------------------------------------------------------------------------
-- Helpers
-- -----------------------------------------------------------------------------
create or replace function private.session_group(p_session_id uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select s.group_id from public.group_sessions s where s.id = p_session_id;
$$;

create or replace function private.can_manage_group(p_group_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.has_permission('groups.manage') or private.teaches_group(p_group_id);
$$;

revoke all on function private.session_group(uuid), private.can_manage_group(uuid) from public;
grant execute on function private.session_group(uuid), private.can_manage_group(uuid)
  to authenticated, service_role;

-- -----------------------------------------------------------------------------
-- Triggers
-- -----------------------------------------------------------------------------
create or replace function private.check_attendance()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_session_group uuid;
  v_starts_at     timestamptz;
  v_enr_group     uuid;
  v_enr_status    text;
begin
  if tg_op = 'UPDATE' and (new.session_id <> old.session_id or new.enrollment_id <> old.enrollment_id) then
    raise exception 'The session and trainee of an attendance record cannot change'
      using errcode = 'P0001', hint = 'attendance_invalid';
  end if;

  select s.group_id, s.starts_at into v_session_group, v_starts_at
  from public.group_sessions s where s.id = new.session_id;
  select e.group_id, e.status into v_enr_group, v_enr_status
  from public.enrollments e where e.id = new.enrollment_id;

  if v_enr_group is distinct from v_session_group or v_enr_status not in ('confirmed', 'completed') then
    raise exception 'The trainee is not an active member of this session''s group'
      using errcode = 'P0001', hint = 'attendance_invalid';
  end if;
  if v_starts_at > now() + interval '15 minutes' then
    raise exception 'Attendance opens 15 minutes before the session starts'
      using errcode = 'P0001', hint = 'session_not_started';
  end if;

  -- Stamps come from the database, never from the client.
  new.recorded_by := coalesce((select auth.uid()), new.recorded_by);
  new.recorded_at := now();
  if tg_op = 'UPDATE' then
    new.created_at := old.created_at;
  end if;
  return new;
end;
$$;
revoke all on function private.check_attendance() from public;

create trigger attendance_check before insert or update on public.attendance
  for each row execute function private.check_attendance();
create trigger attendance_set_updated_at before update on public.attendance
  for each row execute function private.set_updated_at();
create trigger attendance_audit after insert or update or delete on public.attendance
  for each row execute function private.audit_row('id');

create or replace function private.stamp_group_material()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.created_by := coalesce((select auth.uid()), new.created_by);
  else
    new.created_by := old.created_by;
    new.created_at := old.created_at;
    if new.group_id <> old.group_id then
      raise exception 'A material cannot move to another group' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;
revoke all on function private.stamp_group_material() from public;

create trigger group_materials_stamp before insert or update on public.group_materials
  for each row execute function private.stamp_group_material();
create trigger group_materials_set_updated_at before update on public.group_materials
  for each row execute function private.set_updated_at();
create trigger group_materials_audit after insert or update or delete on public.group_materials
  for each row execute function private.audit_row('id');

-- -----------------------------------------------------------------------------
-- Row level security
-- -----------------------------------------------------------------------------
alter table public.attendance      enable row level security;
alter table public.group_materials enable row level security;

create policy "attendance: read" on public.attendance
  for select to authenticated
  using (private.owns_enrollment(enrollment_id)
         or private.can_manage_group(private.session_group(session_id)));
create policy "attendance: insert" on public.attendance
  for insert to authenticated
  with check (private.can_manage_group(private.session_group(session_id)));
create policy "attendance: update" on public.attendance
  for update to authenticated
  using (private.can_manage_group(private.session_group(session_id)))
  with check (private.can_manage_group(private.session_group(session_id)));
create policy "attendance: managers delete" on public.attendance
  for delete to authenticated using ((select private.has_permission('groups.manage')));

create policy "group_materials: read" on public.group_materials
  for select to authenticated
  using (private.can_manage_group(group_id)
         or (is_visible and private.is_enrolled_in_group(group_id)));
create policy "group_materials: insert" on public.group_materials
  for insert to authenticated with check (private.can_manage_group(group_id));
create policy "group_materials: update" on public.group_materials
  for update to authenticated
  using (private.can_manage_group(group_id))
  with check (private.can_manage_group(group_id));
create policy "group_materials: delete" on public.group_materials
  for delete to authenticated using (private.can_manage_group(group_id));

revoke all on public.attendance, public.group_materials from anon, authenticated;
grant select, insert, update, delete on public.attendance, public.group_materials to authenticated;

-- -----------------------------------------------------------------------------
-- Trainer read models
-- -----------------------------------------------------------------------------

-- Groups the caller teaches (or every group for staff with groups.manage when
-- p_all is true), with headline numbers for the dashboard.
create or replace function public.trainer_groups(p_all boolean default false)
returns table (
  group_id uuid, code text, status text, starts_on date, ends_on date,
  course_id uuid, course_slug text, course_title_ar text, course_title_en text,
  active_trainees integer, sessions_total integer, sessions_done integer,
  next_session_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_all boolean := p_all and private.has_permission('groups.manage');
begin
  if v_uid is null or not (private.has_permission('groups.teach') or private.has_permission('groups.manage')) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  return query
  select g.id, g.code, g.status, g.starts_on, g.ends_on,
         c.id, c.slug, c.title_ar, c.title_en,
         (select count(*)::int from public.enrollments e
           where e.group_id = g.id and e.status in ('confirmed', 'completed')),
         (select count(*)::int from public.group_sessions s where s.group_id = g.id),
         (select count(*)::int from public.group_sessions s where s.group_id = g.id and s.ends_at < now()),
         (select min(s.starts_at) from public.group_sessions s where s.group_id = g.id and s.ends_at >= now())
  from public.course_groups g
  join public.courses c on c.id = g.course_id
  where (v_all or exists (select 1 from public.group_trainers t where t.group_id = g.id and t.trainer_id = v_uid))
    and g.status <> 'cancelled'
  order by g.starts_on desc nulls last, g.code;
end;
$$;

-- Active trainees of one group with progress, attendance and exam summary.
create or replace function public.trainer_group_roster(p_group_id uuid)
returns table (
  enrollment_id uuid, user_id uuid, full_name_ar text, full_name_en text, status text,
  lessons_done integer, lessons_total integer,
  present integer, late integer, absent integer, excused integer,
  exams_taken integer, exams_passed integer, best_score numeric
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_course uuid;
  v_total  integer;
begin
  if not private.can_manage_group(p_group_id) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  select g.course_id into v_course from public.course_groups g where g.id = p_group_id;
  select count(*)::int into v_total
  from public.lessons l join public.course_modules m on m.id = l.module_id
  where m.course_id = v_course;

  return query
  select e.id, e.user_id, p.full_name_ar, p.full_name_en, e.status,
         (select count(*)::int from public.lesson_progress lp
            join public.lessons l on l.id = lp.lesson_id
            join public.course_modules m on m.id = l.module_id
           where lp.user_id = e.user_id and m.course_id = v_course and lp.completed_at is not null),
         v_total,
         (select count(*)::int from public.attendance a where a.enrollment_id = e.id and a.status = 'present'),
         (select count(*)::int from public.attendance a where a.enrollment_id = e.id and a.status = 'late'),
         (select count(*)::int from public.attendance a where a.enrollment_id = e.id and a.status = 'absent'),
         (select count(*)::int from public.attendance a where a.enrollment_id = e.id and a.status = 'excused'),
         (select count(distinct t.exam_id)::int from public.exam_attempts t
            join public.exams x on x.id = t.exam_id
           where t.user_id = e.user_id and t.status = 'submitted' and x.course_id = v_course
             and (x.group_id is null or x.group_id = p_group_id)),
         (select count(distinct t.exam_id)::int from public.exam_attempts t
            join public.exams x on x.id = t.exam_id
           where t.user_id = e.user_id and t.passed and x.course_id = v_course
             and (x.group_id is null or x.group_id = p_group_id)),
         (select max(t.score) from public.exam_attempts t
            join public.exams x on x.id = t.exam_id
           where t.user_id = e.user_id and t.status = 'submitted' and x.course_id = v_course
             and (x.group_id is null or x.group_id = p_group_id))
  from public.enrollments e
  join public.profiles p on p.id = e.user_id
  where e.group_id = p_group_id and e.status in ('confirmed', 'completed')
  order by coalesce(p.full_name_ar, p.full_name_en), e.created_at;
end;
$$;

-- Per exam results for one group: one row per trainee and exam they attempted.
create or replace function public.trainer_group_exam_results(p_group_id uuid)
returns table (
  exam_id uuid, title_ar text, title_en text, type text, pass_score numeric,
  enrollment_id uuid, attempts integer, best_score numeric, passed boolean, last_submitted_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.can_manage_group(p_group_id) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  return query
  select x.id, x.title_ar, x.title_en, x.type, x.pass_score, e.id,
         count(t.id)::int, max(t.score), coalesce(bool_or(t.passed), false), max(t.submitted_at)
  from public.course_groups g
  join public.exams x on x.course_id = g.course_id and (x.group_id is null or x.group_id = g.id)
  join public.enrollments e on e.group_id = g.id and e.status in ('confirmed', 'completed')
  join public.exam_attempts t on t.exam_id = x.id and t.user_id = e.user_id and t.status = 'submitted'
  where g.id = p_group_id
  group by x.id, x.title_ar, x.title_en, x.type, x.pass_score, e.id
  order by x.title_en, e.id;
end;
$$;

revoke all on function public.trainer_groups(boolean), public.trainer_group_roster(uuid),
                       public.trainer_group_exam_results(uuid) from public;
grant execute on function public.trainer_groups(boolean), public.trainer_group_roster(uuid),
                          public.trainer_group_exam_results(uuid) to authenticated;
