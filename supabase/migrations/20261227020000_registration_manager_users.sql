-- The registration manager works on trainee accounts: lists them, registers them in a
-- course and changes that registration. Accounts with any staff role stay out of reach.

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
declare
  v_all boolean := private.has_permission('users.manage') or private.has_permission('groups.manage');
begin
  if not (v_all or private.has_permission('registrations.manage')) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  return query
  with matched as (
    select p.id, u.email::text as email, p.full_name_ar, p.full_name_en, p.phone, p.is_active, p.created_at
    from public.profiles p join auth.users u on u.id = p.id
    where (v_all or private.is_trainee_account(p.id))
      and (p_search is null or p_search = ''
       or u.email ilike '%' || p_search || '%'
       or p.full_name_ar ilike '%' || p_search || '%'
       or p.full_name_en ilike '%' || p_search || '%'
       or p.phone ilike '%' || p_search || '%')
  )
  select m.id, m.email, m.full_name_ar, m.full_name_en, m.phone, m.is_active,
         coalesce((select array_agg(ur.role_code order by ur.role_code) from public.user_roles ur where ur.user_id = m.id), '{}'),
         m.created_at, count(*) over ()
  from matched m
  order by m.created_at desc
  limit least(greatest(p_limit, 1), 200) offset greatest(p_offset, 0);
end;
$$;

-- Register in a course: its open group, or the general (unlisted) group made on first use.
create or replace function public.registrar_enroll_course(p_user uuid, p_course uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_code  text;
  v_group uuid;
begin
  if not private.has_permission('registrations.manage') then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if not private.is_trainee_account(p_user) then
    raise exception 'Only trainee accounts can be enrolled here' using errcode = 'P0001', hint = 'not_trainee';
  end if;
  if exists (select 1 from public.enrollments e join public.course_groups g on g.id = e.group_id
             where e.user_id = p_user and g.course_id = p_course and e.status <> 'cancelled') then
    raise exception 'Already enrolled' using errcode = 'P0001', hint = 'already_enrolled';
  end if;
  select left('GEN-' || c.slug, 40) into v_code from public.courses c where c.id = p_course;
  if v_code is null then
    raise exception 'No such course' using errcode = '22023';
  end if;
  select id into v_group from public.course_groups
   where course_id = p_course and (status = 'open' or code = v_code)
   order by (status = 'open') desc, created_at desc
   limit 1;
  if v_group is null then
    insert into public.course_groups (course_id, code, capacity, status)
    values (p_course, v_code, 1000, 'draft')
    returning id into v_group;
  end if;
  update public.enrollments set status = 'confirmed' where user_id = p_user and group_id = v_group;
  if not found then
    insert into public.enrollments (user_id, group_id, status, created_by)
    values (p_user, v_group, 'confirmed', (select auth.uid()));
  end if;
end;
$$;

create or replace function public.registrar_set_enrollment(p_enrollment uuid, p_status text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid;
begin
  if not private.has_permission('registrations.manage') then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if p_status not in ('confirmed', 'completed', 'cancelled') then
    raise exception 'Invalid status' using errcode = '22023';
  end if;
  select user_id into v_user from public.enrollments where id = p_enrollment;
  if v_user is null or not private.is_trainee_account(v_user) then
    raise exception 'Only trainee accounts can be changed here' using errcode = 'P0001', hint = 'not_trainee';
  end if;
  update public.enrollments set status = p_status where id = p_enrollment;
end;
$$;

revoke all on function public.registrar_enroll_course(uuid, uuid), public.registrar_set_enrollment(uuid, text) from public, anon;
grant execute on function public.registrar_enroll_course(uuid, uuid), public.registrar_set_enrollment(uuid, text) to authenticated;
