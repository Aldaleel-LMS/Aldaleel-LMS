-- A registration lasts six months from the day it becomes active (or the number of days set on
-- the course). After that the course's content and exams close; results and certificates stay.

alter table public.enrollments add column expires_at timestamptz;

create or replace function private.stamp_enrollment_period()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_days integer;
begin
  if new.status = 'confirmed' then
    -- Starting, or starting again after a cancellation, opens a new period.
    if tg_op = 'INSERT' or old.status = 'cancelled' then
      new.confirmed_at := now();
      new.expires_at := null;
    end if;
    new.confirmed_at := coalesce(new.confirmed_at, now());
    if new.expires_at is null then
      select c.access_days into v_days
        from public.course_groups g join public.courses c on c.id = g.course_id
       where g.id = new.group_id;
      new.expires_at := new.confirmed_at
        + case when v_days is null then interval '6 months' else make_interval(days => v_days) end;
    end if;
  end if;
  return new;
end;
$$;

revoke all on function private.stamp_enrollment_period() from public, anon, authenticated;

-- Named to run after enrollments_stamp_status.
create trigger enrollments_stamp_z_period before insert or update of status on public.enrollments
  for each row execute function private.stamp_enrollment_period();

-- Registrations already active get their end date from the day they started.
update public.enrollments e
   set confirmed_at = coalesce(e.confirmed_at, e.created_at),
       expires_at = coalesce(e.confirmed_at, e.created_at)
         + case when c.access_days is null then interval '6 months' else make_interval(days => c.access_days) end
  from public.course_groups g join public.courses c on c.id = g.course_id
 where g.id = e.group_id and e.status in ('confirmed', 'completed');

create or replace function private.has_course_access(p_course_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select (select auth.uid()) is not null and (
    exists (
      select 1 from public.enrollments e join public.course_groups g on g.id = e.group_id
      where g.course_id = p_course_id and e.user_id = (select auth.uid())
        and e.status in ('confirmed', 'completed')
        and (e.expires_at is null or e.expires_at > now())
    )
    or private.has_package_access(p_course_id, array['content'])
    or (private.has_permission('groups.teach') and exists (
      select 1 from public.group_trainers t join public.course_groups g on g.id = t.group_id
      where g.course_id = p_course_id and t.trainer_id = (select auth.uid())
    ))
    or private.has_permission('catalog.manage')
  );
$$;

create or replace function private.can_take_exam(p_exam_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select (select auth.uid()) is not null and (
    private.has_permission('exams.manage')
    or exists (
      select 1 from public.exams x
      where x.id = p_exam_id and x.status = 'published'
        and private.has_permission('exams.take')
        and exists (
          select 1 from public.enrollments e join public.course_groups g on g.id = e.group_id
          where e.user_id = (select auth.uid()) and e.status in ('confirmed', 'completed')
            and (e.expires_at is null or e.expires_at > now())
            and g.course_id = x.course_id and (x.group_id is null or g.id = x.group_id)
        )
    )
  );
$$;

create or replace function private.can_use_tutor()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select (select auth.uid()) is not null
    and exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.is_active)
    and (
      private.has_role('admin') or private.has_role('trainer')
      or exists (select 1 from public.enrollments e
                 where e.user_id = (select auth.uid()) and e.status in ('confirmed', 'completed')
                   and (e.expires_at is null or e.expires_at > now()))
    );
$$;

create or replace function public.my_exams()
returns table(exam_id uuid, course_id uuid, title_ar text, title_en text, type text, duration_min integer, question_count integer, pass_score numeric, max_attempts integer, opens_at timestamptz, closes_at timestamptz, attempts_used integer, best_score numeric, passed boolean, open_attempt uuid, last_attempt uuid)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  perform private.close_expired_attempts(v_uid);
  return query
  select x.id, x.course_id, x.title_ar, x.title_en, x.type, x.duration_min,
         coalesce(x.question_count, (select count(*)::int from public.exam_questions eq where eq.exam_id = x.id)),
         x.pass_score, x.max_attempts, x.opens_at, x.closes_at,
         (select count(*)::int from public.exam_attempts t where t.exam_id = x.id and t.user_id = v_uid),
         (select max(t.score) from public.exam_attempts t where t.exam_id = x.id and t.user_id = v_uid),
         coalesce((select bool_or(t.passed) from public.exam_attempts t where t.exam_id = x.id and t.user_id = v_uid), false),
         (select t.id from public.exam_attempts t
          where t.exam_id = x.id and t.user_id = v_uid and t.status = 'in_progress'),
         (select t.id from public.exam_attempts t
          where t.exam_id = x.id and t.user_id = v_uid and t.status = 'submitted'
          order by t.attempt_no desc limit 1)
  from public.exams x
  where x.status = 'published' and (private.has_permission('exams.manage') or exists (
    select 1 from public.enrollments e join public.course_groups g on g.id = e.group_id
    where e.user_id = v_uid and e.status in ('confirmed', 'completed')
      and (e.expires_at is null or e.expires_at > now())
      and g.course_id = x.course_id and (x.group_id is null or g.id = x.group_id)))
  order by x.closes_at nulls last, x.created_at;
end;
$$;
