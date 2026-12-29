-- The administration sends groups and certificates to the trainer's panel.

alter table public.course_groups add column sent_to_trainer_at timestamptz;
grant select (sent_to_trainer_at) on public.course_groups to anon, authenticated;
alter table public.issued_certificates add column sent_to_trainer_at timestamptz;

create or replace function public.send_group_to_trainer(p_group_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.has_permission('groups.manage') then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  update public.course_groups g set sent_to_trainer_at = now()
  where g.id = p_group_id and exists (select 1 from public.group_trainers t where t.group_id = g.id);
  if not found then
    raise exception 'The group has no trainer' using errcode = 'P0001', hint = 'no_trainer';
  end if;
end $$;

create or replace function public.send_certificate_to_trainer(p_certificate_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.has_permission('certificates.manage') then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  update public.issued_certificates c set sent_to_trainer_at = now()
  where c.id = p_certificate_id and c.revoked_at is null and exists (
    select 1 from public.enrollments e join public.group_trainers t on t.group_id = e.group_id
    where e.id = c.enrollment_id);
  if not found then
    raise exception 'The certificate has no trainer' using errcode = 'P0001', hint = 'no_trainer';
  end if;
end $$;

revoke all on function public.send_group_to_trainer(uuid), public.send_certificate_to_trainer(uuid) from public, anon;
grant execute on function public.send_group_to_trainer(uuid), public.send_certificate_to_trainer(uuid) to authenticated;

-- Trainers do not read registrations (staff notes and amounts stay private), so this answers
-- "is this registration in a group I teach?" for them.
create or replace function private.teaches_enrollment(p_enrollment_id uuid)
returns boolean language sql stable security definer set search_path to '' as $$
  select exists (select 1 from public.enrollments e
                 where e.id = p_enrollment_id and private.teaches_group(e.group_id));
$$;
revoke all on function private.teaches_enrollment(uuid) from public;
grant execute on function private.teaches_enrollment(uuid) to authenticated, anon;

-- A trainer sees a certificate of their own group once it has been sent to them.
create policy "issued_certificates: trainer reads sent" on public.issued_certificates
  for select to authenticated
  using (sent_to_trainer_at is not null and private.teaches_enrollment(enrollment_id));

-- The course of a sent certificate, which decides its design.
create or replace function public.sent_certificate_course(p_certificate_id uuid)
returns table (course_id uuid, course_code text)
language sql stable security definer set search_path to '' as $$
  select c.id, c.code
  from public.issued_certificates i
  join public.enrollments e on e.id = i.enrollment_id
  join public.course_groups g on g.id = e.group_id
  join public.courses c on c.id = g.course_id
  where i.id = p_certificate_id and i.sent_to_trainer_at is not null and private.teaches_group(g.id);
$$;

-- What was sent: a trainer gets their own groups only, the administration all of them.
-- Names, numbers and status only.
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
        'issued_at', i.issued_at)
        order by i.holder_name_en)
      from public.issued_certificates i
      join public.enrollments e on e.id = i.enrollment_id
      join mine m on m.id = e.group_id
      where i.sent_to_trainer_at is not null and i.revoked_at is null), '[]'::jsonb));
$$;

revoke all on function public.sent_certificate_course(uuid), public.trainer_inbox() from public, anon;
grant execute on function public.sent_certificate_course(uuid), public.trainer_inbox() to authenticated;

-- The pictures on the certificate, to open what was sent.
do $$
begin
  if to_regclass('storage.buckets') is null then
    return;
  end if;
  execute 'create policy "certificate-assets: trainer reads" on storage.objects for select to authenticated using (
             bucket_id = ''certificate-assets'' and exists (
               select 1 from public.issued_certificates c
               where c.sent_to_trainer_at is not null and private.teaches_enrollment(c.enrollment_id)))';
end $$;
