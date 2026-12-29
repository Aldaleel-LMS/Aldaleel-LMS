-- The administration sends a group to one of its course's trainers; that trainer then delivers each
-- certificate to the trainee's account (owner's decision).

create or replace function public.assign_group_trainer(p_group_id uuid, p_trainer_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_course uuid;
begin
  if not private.has_permission('groups.manage') then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  select course_id into v_course from public.course_groups where id = p_group_id;
  if not exists (select 1 from public.course_trainers a where a.course_id = v_course and a.trainer_id = p_trainer_id) then
    raise exception 'The trainer does not present this course' using errcode = 'P0001', hint = 'wrong_trainer';
  end if;
  delete from public.group_trainers where group_id = p_group_id and trainer_id <> p_trainer_id;
  insert into public.group_trainers (group_id, trainer_id) values (p_group_id, p_trainer_id) on conflict do nothing;
  -- The trainees follow their group to its trainer, and with them what they read.
  update public.enrollments set trainer_id = p_trainer_id
  where group_id = p_group_id and status <> 'cancelled' and trainer_id is distinct from p_trainer_id;
end $$;

alter table public.issued_certificates add column sent_to_trainee_at timestamptz;
-- Certificates already issued stay where their holders can see them.
update public.issued_certificates set sent_to_trainee_at = now();

create or replace function private.enrollment_has_trainer(p_enrollment_id uuid)
returns boolean language sql stable security definer set search_path to '' as $$
  select exists (select 1 from public.enrollments e join public.group_trainers t on t.group_id = e.group_id
                 where e.id = p_enrollment_id);
$$;
revoke all on function private.enrollment_has_trainer(uuid) from public;
grant execute on function private.enrollment_has_trainer(uuid) to authenticated, anon;

-- The holder sees a certificate once their trainer sent it. With no trainer there is nobody to wait for.
create policy "issued_certificates: holder after delivery" on public.issued_certificates
  as restrictive for select to authenticated
  using (sent_to_trainee_at is not null
    or not private.owns_enrollment(enrollment_id)
    or private.has_permission('certificates.manage')
    or not private.enrollment_has_trainer(enrollment_id));

create or replace function public.send_certificate_to_trainee(p_certificate_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.issued_certificates c set sent_to_trainee_at = now()
  where c.id = p_certificate_id and c.revoked_at is null and c.sent_to_trainer_at is not null
    and private.teaches_enrollment(c.enrollment_id);
  if not found then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
end $$;

revoke all on function public.assign_group_trainer(uuid, uuid), public.send_certificate_to_trainee(uuid) from public, anon;
grant execute on function public.assign_group_trainer(uuid, uuid), public.send_certificate_to_trainee(uuid) to authenticated;

create or replace function public.trainer_inbox()
returns jsonb language sql stable security definer set search_path to '' as $$
  with mine as (
    select g.id, g.code, g.course_id, g.starts_on, g.ends_on, g.sent_to_trainer_at,
           c.title_ar, c.title_en
    from public.course_groups g
    join public.courses c on c.id = g.course_id
    where private.teaches_group(g.id) or private.has_permission('groups.manage')
  )
  select jsonb_build_object(
    'groups', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', m.id, 'code', m.code, 'course_id', m.course_id, 'title_ar', m.title_ar, 'title_en', m.title_en,
        'starts_on', m.starts_on, 'ends_on', m.ends_on,
        'members', coalesce((
          select jsonb_agg(jsonb_build_object(
            'id', e.id, 'no', coalesce(e.reg_no, e.trainee_code), 'status', e.status,
            'name_ar', p.full_name_ar, 'name_en', p.full_name_en)
            order by coalesce(e.reg_no, e.trainee_code))
          from public.enrollments e
          join public.profiles p on p.id = e.user_id
          where e.group_id = m.id and e.status in ('confirmed', 'completed', 'cancelled')), '[]'::jsonb))
        order by m.code)
      from mine m where m.sent_to_trainer_at is not null), '[]'::jsonb),
    'certificates', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', i.id, 'course_id', m.course_id, 'title_ar', m.title_ar, 'title_en', m.title_en,
        'cert_no', i.cert_no, 'name_ar', i.holder_name_ar, 'name_en', i.holder_name_en,
        'issued_at', i.issued_at, 'delivered_at', i.sent_to_trainee_at)
        order by i.holder_name_en)
      from public.issued_certificates i
      join public.enrollments e on e.id = i.enrollment_id
      join mine m on m.id = e.group_id
      where i.sent_to_trainer_at is not null and i.revoked_at is null), '[]'::jsonb));
$$;
