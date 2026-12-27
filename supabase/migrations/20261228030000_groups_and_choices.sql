-- Groups number themselves, the registrar places a trainee in a trainer's group, and a new
-- trainee says which course and trainer they want when signing up.

-- A group left without a code gets the course's next one, e.g. PMP-G-01.
create or replace function private.give_group_code()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  v_course text;
begin
  if btrim(new.code) = '' then  -- null stays refused
    select c.code into v_course from public.courses c where c.id = new.course_id;
    loop
      new.code := private.next_serial(coalesce(v_course, 'GRP') || '-G', 2);
      exit when not exists (select 1 from public.course_groups g where g.code = new.code);
    end loop;
  end if;
  return new;
end;
$$;
create trigger course_groups_code before insert on public.course_groups
  for each row execute function private.give_group_code();
alter table public.course_groups alter column code set default '';

-- The groups a registrar can place someone in: open ones, with their trainers and free seats.
create or replace function public.registration_groups()
returns table (id uuid, code text, course_id uuid, trainer_ids uuid[], free integer, starts_on date)
language sql stable security definer set search_path = ''
as $$
  select g.id, g.code, g.course_id,
         array(select t.trainer_id from public.group_trainers t where t.group_id = g.id),
         g.capacity - (select count(*)::int from public.enrollments e where e.group_id = g.id and e.status <> 'cancelled'),
         g.starts_on
    from public.course_groups g
   where g.status = 'open' and private.has_permission('registrations.manage')
   order by g.starts_on nulls last, g.code;
$$;
revoke all on function public.registration_groups() from public, anon;
grant execute on function public.registration_groups() to authenticated;

drop function public.registration_enroll(uuid[], uuid, uuid, date);
create function public.registration_enroll(
  p_users uuid[], p_course uuid, p_trainer uuid, p_date date, p_group uuid default null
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
  if p_date is null or coalesce(cardinality(p_users), 0) not between 1 and 200 then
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
       set status = 'pending', amount_due_lyd = v_fee, trainer_id = p_trainer, subscribed_on = p_date
     where user_id = v_user and group_id = v_group;
    if not found then
      insert into public.enrollments (user_id, group_id, amount_due_lyd, trainer_id, subscribed_on, created_by)
      values (v_user, v_group, v_fee, p_trainer, p_date, (select auth.uid()));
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
revoke all on function public.registration_enroll(uuid[], uuid, uuid, date, uuid) from public, anon;
grant execute on function public.registration_enroll(uuid[], uuid, uuid, date, uuid) to authenticated;

-- What the trainee asked for at sign-up.
alter table public.profiles
  add column wanted_course_id uuid references public.courses (id) on delete set null,
  add column wanted_trainer_id uuid references public.profiles (id) on delete set null;
create index profiles_wanted_course_idx on public.profiles (wanted_course_id);
create index profiles_wanted_trainer_idx on public.profiles (wanted_trainer_id);

-- Runs after on_auth_user_created (triggers fire by name). Anything not a real choice is ignored.
create or replace function private.keep_signup_choice()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  update public.profiles
     set wanted_course_id = (select c.id from public.courses c
                              where c.id::text = new.raw_user_meta_data ->> 'course_id' and c.status = 'published'),
         wanted_trainer_id = (select r.user_id from public.user_roles r
                               where r.user_id::text = new.raw_user_meta_data ->> 'trainer_id' and r.role_code = 'trainer')
   where id = new.id;
  return new;
end;
$$;
create trigger on_auth_user_wanted after insert on auth.users
  for each row execute function private.keep_signup_choice();

-- The trainers a visitor can choose from when signing up: names only.
create or replace function public.public_trainers()
returns table (id uuid, name_ar text, name_en text)
language sql stable security definer set search_path = ''
as $$
  select p.id, private.person_name(p.id, 'ar'), private.person_name(p.id, 'en')
    from public.user_roles r join public.profiles p on p.id = r.user_id
   where r.role_code = 'trainer' and p.is_active and p.trainer_code is not null
   order by 3;
$$;
revoke all on function public.public_trainers() from public;
grant execute on function public.public_trainers() to anon, authenticated;
