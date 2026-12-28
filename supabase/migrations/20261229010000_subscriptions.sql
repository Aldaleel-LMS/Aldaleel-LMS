-- The Subscribers tab: a subscription has a chosen length, and can be changed, cancelled, or
-- (only while it is a mistake nothing hangs on) deleted.

alter table public.enrollments add column access_months smallint
  check (access_months between 1 and 36);

-- The chosen length wins over the course's own period.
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
      new.expires_at := new.confirmed_at + case
        when new.access_months is not null then make_interval(months => new.access_months)
        when v_days is null then interval '6 months'
        else make_interval(days => v_days) end;
    end if;
  end if;
  return new;
end;
$$;

drop function public.registration_enroll(uuid[], uuid, uuid, date, uuid);
create function public.registration_enroll(
  p_users uuid[], p_course uuid, p_trainer uuid, p_date date, p_group uuid default null,
  p_months integer default null
) returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_code  text;
  v_group uuid;
  v_user  uuid;
  v_done  integer := 0;
  v_fee   numeric := private.course_price(p_course);
begin
  if not private.has_permission('registrations.manage') then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if p_date is null or coalesce(cardinality(p_users), 0) not between 1 and 200
     or (p_months is not null and p_months not between 1 and 36) then
    raise exception 'Invalid registration' using errcode = '22023';
  end if;
  if p_trainer is null then
    raise exception 'Choose the trainer' using errcode = 'P0001', hint = 'trainer_required';
  end if;
  perform private.check_trainer(p_trainer);
  if v_fee is null then
    raise exception 'The course has no price' using errcode = 'P0001', hint = 'no_price';
  end if;
  select left('GEN-' || c.slug, 40) into v_code from public.courses c where c.id = p_course;
  if v_code is null then
    raise exception 'No such course' using errcode = '22023';
  end if;
  if p_group is not null then
    -- The chosen group: of this course, still running, taught by this trainer and with seats left.
    select g.id into v_group from public.course_groups g
     where g.id = p_group and g.course_id = p_course and g.status not in ('cancelled', 'completed')
       and (not exists (select 1 from public.group_trainers t where t.group_id = g.id)
            or exists (select 1 from public.group_trainers t where t.group_id = g.id and t.trainer_id = p_trainer))
     for update;
    if v_group is null then
      raise exception 'This group is not available for the course and trainer'
        using errcode = 'P0001', hint = 'group_unavailable';
    end if;
  else
    select id into v_group from public.course_groups
     where course_id = p_course and (status = 'open' or code = v_code)
     order by (status = 'open') desc, created_at desc
     limit 1;
    if v_group is null then
      insert into public.course_groups (course_id, code, capacity, status)
      values (p_course, v_code, 1000, 'draft')
      returning id into v_group;
    end if;
  end if;
  foreach v_user in array p_users loop
    continue when not private.is_trainee_account(v_user);
    continue when exists (select 1 from public.enrollments e join public.course_groups g on g.id = e.group_id
                          where e.user_id = v_user and g.course_id = p_course and e.status <> 'cancelled');
    -- A cancelled registration is opened again, waiting for payment like a new one.
    update public.enrollments
       set status = 'pending', amount_due_lyd = v_fee, trainer_id = p_trainer, subscribed_on = p_date,
           access_months = p_months, confirmed_at = null, expires_at = null
     where user_id = v_user and group_id = v_group;
    if not found then
      insert into public.enrollments (user_id, group_id, amount_due_lyd, trainer_id, subscribed_on, created_by, access_months)
      values (v_user, v_group, v_fee, p_trainer, p_date, (select auth.uid()), p_months);
    end if;
    v_done := v_done + 1;
  end loop;
  if p_group is not null and (select count(*) from public.enrollments where group_id = v_group and status <> 'cancelled')
                             > (select capacity from public.course_groups where id = v_group) then
    raise exception 'The group does not have enough seats' using errcode = 'P0001', hint = 'group_full';
  end if;
  return v_done;
end;
$$;
revoke all on function public.registration_enroll(uuid[], uuid, uuid, date, uuid, integer) from public, anon;
grant execute on function public.registration_enroll(uuid[], uuid, uuid, date, uuid, integer) to authenticated;

-- A registration manager changes trainees' subscriptions only; the system manager changes any.
create or replace function private.check_subscription(p_enrollment uuid)
returns public.enrollments
language plpgsql security definer set search_path = ''
as $$
declare
  v_row public.enrollments;
begin
  if not private.has_permission('registrations.manage') then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  select * into v_row from public.enrollments where id = p_enrollment for update;
  if v_row.id is null then
    raise exception 'No such subscription' using errcode = '22023';
  end if;
  if not private.has_role('admin') and not private.is_trainee_account(v_row.user_id) then
    raise exception 'Only trainee accounts can be changed here' using errcode = 'P0001', hint = 'not_trainee';
  end if;
  return v_row;
end;
$$;
revoke all on function private.check_subscription(uuid) from public, anon, authenticated;

-- A subscription nothing hangs on: never active, no money, receipt, certificate or attendance.
create or replace function private.subscription_deletable(p_enrollment uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.enrollments where id = p_enrollment and status = 'pending' and confirmed_at is null)
     and not exists (select 1 from public.payments where enrollment_id = p_enrollment)
     and not exists (select 1 from public.payment_receipts where enrollment_id = p_enrollment)
     and not exists (select 1 from public.issued_certificates where enrollment_id = p_enrollment)
     and not exists (select 1 from public.attendance where enrollment_id = p_enrollment);
$$;
revoke all on function private.subscription_deletable(uuid) from public, anon, authenticated;

create or replace function public.subscriptions_list()
returns table (
  id uuid, user_id uuid, code text, trainee_ar text, trainee_en text,
  course_id uuid, course_ar text, course_en text,
  trainer_id uuid, trainer_ar text, trainer_en text,
  subscribed_on date, expires_at timestamptz, months integer, status text, deletable boolean
)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not private.has_permission('registrations.manage') then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  return query
  select e.id, e.user_id, coalesce(e.reg_no, e.trainee_code),
         private.person_name(e.user_id, 'ar'), private.person_name(e.user_id, 'en'),
         c.id, c.title_ar, c.title_en,
         e.trainer_id, private.person_name(e.trainer_id, 'ar'), private.person_name(e.trainer_id, 'en'),
         e.subscribed_on, e.expires_at, e.access_months::integer, e.status,
         private.subscription_deletable(e.id)
    from public.enrollments e
    join public.course_groups g on g.id = e.group_id
    join public.courses c on c.id = g.course_id
   order by coalesce(e.reg_no, e.trainee_code), e.created_at;
end;
$$;

-- The trainer, the date and the length. The number does not change.
create or replace function public.subscription_edit(
  p_enrollment uuid, p_trainer uuid, p_date date, p_months integer default null
) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_row public.enrollments := private.check_subscription(p_enrollment);
begin
  if v_row.status = 'cancelled' or p_date is null or (p_months is not null and p_months not between 1 and 36) then
    raise exception 'This subscription cannot be changed' using errcode = '22023';
  end if;
  if p_trainer is distinct from v_row.trainer_id then
    perform private.check_trainer(p_trainer);
  end if;
  update public.enrollments
     set trainer_id = p_trainer,
         subscribed_on = p_date,
         access_months = coalesce(p_months, access_months),
         expires_at = case when p_months is not null and confirmed_at is not null
                           then confirmed_at + make_interval(months => p_months) else expires_at end
   where id = p_enrollment;
end;
$$;

create or replace function public.subscription_cancel(p_enrollment uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.check_subscription(p_enrollment);
  update public.enrollments set status = 'cancelled' where id = p_enrollment;
end;
$$;

create or replace function public.subscription_delete(p_enrollment uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.check_subscription(p_enrollment);
  if not private.subscription_deletable(p_enrollment) then
    raise exception 'It has a history: cancel it instead' using errcode = 'P0001', hint = 'has_history';
  end if;
  delete from public.enrollments where id = p_enrollment;
end;
$$;

revoke all on function public.subscriptions_list(), public.subscription_edit(uuid, uuid, date, integer),
  public.subscription_cancel(uuid), public.subscription_delete(uuid) from public, anon;
grant execute on function public.subscriptions_list(), public.subscription_edit(uuid, uuid, date, integer),
  public.subscription_cancel(uuid), public.subscription_delete(uuid) to authenticated;
