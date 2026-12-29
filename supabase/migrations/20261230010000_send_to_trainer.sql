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

-- A trainer sees a certificate of their own group once it has been sent to them.
create policy "issued_certificates: trainer reads sent" on public.issued_certificates
  for select to authenticated
  using (sent_to_trainer_at is not null and exists (
    select 1 from public.enrollments e
    where e.id = enrollment_id and private.teaches_group(e.group_id)));

-- The pictures on the certificate, to open what was sent.
do $$
begin
  if to_regclass('storage.buckets') is null then
    return;
  end if;
  execute 'create policy "certificate-assets: trainer reads" on storage.objects for select to authenticated using (
             bucket_id = ''certificate-assets'' and exists (
               select 1 from public.issued_certificates c
               join public.enrollments e on e.id = c.enrollment_id
               where c.sent_to_trainer_at is not null and private.teaches_group(e.group_id)))';
end $$;
