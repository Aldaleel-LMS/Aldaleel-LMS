-- What the administration sends waits until the trainer adds it to their course (owner's decision).

alter table public.course_groups add column accepted_at timestamptz;
alter table public.issued_certificates add column accepted_at timestamptz;

create or replace function public.accept_group(p_group_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.course_groups g set accepted_at = now()
  where g.id = p_group_id and g.sent_to_trainer_at is not null and private.teaches_group(g.id);
  if not found then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
end $$;

create or replace function public.accept_certificate(p_certificate_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.issued_certificates c set accepted_at = now()
  where c.id = p_certificate_id and c.revoked_at is null and c.sent_to_trainer_at is not null
    and private.teaches_enrollment(c.enrollment_id);
  if not found then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
end $$;

revoke all on function public.accept_group(uuid), public.accept_certificate(uuid) from public, anon;
grant execute on function public.accept_group(uuid), public.accept_certificate(uuid) to authenticated;

create or replace function public.trainer_inbox()
returns jsonb language sql stable security definer set search_path to '' as $$
  with mine as (
    select g.id, g.code, g.course_id, g.starts_on, g.ends_on, g.sent_to_trainer_at, g.accepted_at,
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
        'pending', m.accepted_at is null or m.accepted_at < m.sent_to_trainer_at,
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
        'issued_at', i.issued_at, 'delivered_at', i.sent_to_trainee_at,
        'pending', i.accepted_at is null or i.accepted_at < i.sent_to_trainer_at)
        order by i.holder_name_en)
      from public.issued_certificates i
      join public.enrollments e on e.id = i.enrollment_id
      join mine m on m.id = e.group_id
      where i.sent_to_trainer_at is not null and i.revoked_at is null), '[]'::jsonb));
$$;

-- The group's trainer is told when a group or one of its certificates arrives.
create or replace function private.notify_group_sent()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.notifications (user_id, kind, title_ar, title_en, body_ar, body_en, link)
  select t.trainer_id, 'group_sent', 'وصلتك مجموعة جديدة', 'A new group has arrived', new.code, new.code, '/trainer'
  from public.group_trainers t where t.group_id = new.id;
  return new;
end $$;

create trigger notify_group_sent after update of sent_to_trainer_at on public.course_groups
  for each row when (new.sent_to_trainer_at is distinct from old.sent_to_trainer_at and new.sent_to_trainer_at is not null)
  execute function private.notify_group_sent();

create or replace function private.notify_certificate_sent()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.notifications (user_id, kind, title_ar, title_en, body_ar, body_en, link)
  select t.trainer_id, 'certificate_sent', 'وصلتك شهادة جديدة', 'A new certificate has arrived',
    new.holder_name_ar, new.holder_name_en, '/trainer'
  from public.enrollments e join public.group_trainers t on t.group_id = e.group_id
  where e.id = new.enrollment_id;
  return new;
end $$;

create trigger notify_certificate_sent after update of sent_to_trainer_at on public.issued_certificates
  for each row when (new.sent_to_trainer_at is distinct from old.sent_to_trainer_at and new.sent_to_trainer_at is not null)
  execute function private.notify_certificate_sent();
