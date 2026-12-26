-- Certificate settings per course: rules, colours, texts, signatories and images.
create table public.certificate_designs (
  course_id            uuid primary key references public.courses (id) on delete cascade,
  enabled              boolean not null default true,
  auto_issue           boolean not null default false,
  require_domain_exams boolean not null default false,
  show_verification    boolean not null default true,
  design               jsonb not null default '{}'::jsonb check (jsonb_typeof(design) = 'object'),
  updated_at           timestamptz not null default now()
);
create trigger certificate_designs_audit after insert or update or delete on public.certificate_designs
  for each row execute function private.audit_row('course_id');
alter table public.certificate_designs enable row level security;
create policy "certificate_designs: read" on public.certificate_designs for select to authenticated using (true);
create policy "certificate_designs: manage" on public.certificate_designs for all to authenticated
  using ((select private.has_permission('certificates.manage')))
  with check ((select private.has_permission('certificates.manage')));
revoke all on public.certificate_designs from anon, authenticated;
grant select, insert, update, delete on public.certificate_designs to authenticated;

-- What still stands between a trainee and a completion certificate, or null.
create or replace function private.completion_blocker(p_user uuid, p_course uuid)
returns text language sql stable security definer set search_path = ''
as $$
  select case
    when not exists (select 1 from public.lessons l join public.course_modules m on m.id = l.module_id
                     where m.course_id = p_course)
      or exists (select 1 from public.lessons l join public.course_modules m on m.id = l.module_id
                 where m.course_id = p_course and not exists (
                   select 1 from public.lesson_progress lp
                   where lp.lesson_id = l.id and lp.user_id = p_user and lp.completed_at is not null))
      then 'lessons'
    when not exists (select 1 from public.exam_attempts a join public.exams x on x.id = a.exam_id
                     where a.user_id = p_user and x.course_id = p_course and x.type = 'final'
                       and x.status = 'published' and a.status = 'submitted' and a.passed is true and a.score >= 70)
      then 'final'
    when coalesce((select d.require_domain_exams from public.certificate_designs d where d.course_id = p_course), false)
      and exists (select 1 from public.exams x
                  where x.course_id = p_course and x.type = 'quiz' and x.status = 'published' and not exists (
                    select 1 from public.exam_attempts a
                    where a.exam_id = x.id and a.user_id = p_user and a.status = 'submitted' and a.passed is true))
      then 'domains'
  end;
$$;

create or replace function private.issue_certificate_core(
  p_enrollment_id uuid, p_type text, p_holder_name_ar text, p_holder_name_en text, p_issuer uuid)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  v_enr     record;
  v_name_ar text;
  v_name_en text;
  v_id      uuid;
  v_block   text;
begin
  if p_type not in ('completion', 'attendance') then
    raise exception 'Unknown certificate type' using errcode = '23514';
  end if;

  select e.id, e.status, e.user_id, p.full_name_ar, p.full_name_en,
         c.id as course_id, c.title_ar, c.title_en, c.duration_hours
    into v_enr
  from public.enrollments e
  join public.profiles p on p.id = e.user_id
  join public.course_groups g on g.id = e.group_id
  join public.courses c on c.id = g.course_id
  where e.id = p_enrollment_id;

  if not found or v_enr.status not in ('confirmed', 'completed') then
    raise exception 'Only a confirmed or completed registration can receive a certificate'
      using errcode = 'P0001', hint = 'certificate_not_eligible';
  end if;
  if exists (select 1 from public.certificate_designs d where d.course_id = v_enr.course_id and not d.enabled) then
    raise exception 'Certificates are turned off for this course'
      using errcode = 'P0001', hint = 'certificate_disabled';
  end if;

  if p_type = 'completion' then
    v_block := private.completion_blocker(v_enr.user_id, v_enr.course_id);
    if v_block is not null then
      raise exception '%', case v_block
          when 'lessons' then 'The trainee has not completed all lessons of the course'
          when 'final' then 'The trainee has not passed the final exam with at least 70 percent'
          else 'The trainee has not passed the domain exams' end
        using errcode = 'P0001', hint = 'certificate_requirements_unmet';
    end if;
  end if;

  v_name_ar := nullif(btrim(coalesce(p_holder_name_ar, v_enr.full_name_ar, '')), '');
  v_name_en := nullif(btrim(coalesce(p_holder_name_en, v_enr.full_name_en, '')), '');
  if v_name_ar is null and v_name_en is null then
    raise exception 'The certificate needs the holder''s name'
      using errcode = 'P0001', hint = 'holder_name_missing';
  end if;
  if char_length(coalesce(v_name_ar, '')) > 120 or char_length(coalesce(v_name_en, '')) > 120 then
    raise exception 'Name too long' using errcode = '23514';
  end if;

  if exists (select 1 from public.issued_certificates c
             where c.enrollment_id = p_enrollment_id and c.type = p_type and c.revoked_at is null) then
    raise exception 'A valid certificate of this type already exists'
      using errcode = 'P0001', hint = 'certificate_exists';
  end if;

  insert into public.issued_certificates (enrollment_id, type, verification_code, holder_name_ar, holder_name_en,
                                          course_title_ar, course_title_en, duration_hours, issued_by)
  values (p_enrollment_id, p_type, private.new_verification_code(), v_name_ar, v_name_en,
          v_enr.title_ar, v_enr.title_en, v_enr.duration_hours, p_issuer)
  returning id into v_id;

  insert into public.notifications (user_id, kind, title_ar, title_en, body_ar, body_en, link)
  values (v_enr.user_id, 'certificate_issued',
          'صدرت لك شهادة', 'A certificate was issued to you',
          v_enr.title_ar, v_enr.title_en, '/learn/certificate?id=' || v_id);
  return v_id;
end;
$$;
revoke all on function private.completion_blocker(uuid, uuid),
                       private.issue_certificate_core(uuid, text, text, text, uuid) from public, anon, authenticated;

create or replace function public.issue_certificate(
  p_enrollment_id uuid, p_type text, p_holder_name_ar text default null, p_holder_name_en text default null)
returns uuid language plpgsql security definer set search_path = ''
as $$
begin
  if (select auth.uid()) is null or not private.has_permission('certificates.manage') then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  return private.issue_certificate_core(p_enrollment_id, p_type, p_holder_name_ar, p_holder_name_en, (select auth.uid()));
end;
$$;

-- Issues on its own when a course asks for it and the trainee has just met the requirements.
create or replace function private.auto_issue_certificate()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  v_course uuid;
  v_enr    uuid;
begin
  if tg_table_name = 'exam_attempts' then
    if new.status <> 'submitted' or new.passed is not true then return new; end if;
    select x.course_id into v_course from public.exams x where x.id = new.exam_id;
  else
    if new.completed_at is null then return new; end if;
    select m.course_id into v_course from public.lessons l join public.course_modules m on m.id = l.module_id
     where l.id = new.lesson_id;
  end if;
  if not exists (select 1 from public.certificate_designs d
                 where d.course_id = v_course and d.enabled and d.auto_issue) then
    return new;
  end if;
  select e.id into v_enr from public.enrollments e join public.course_groups g on g.id = e.group_id
   where e.user_id = new.user_id and g.course_id = v_course and e.status in ('confirmed', 'completed')
   limit 1;
  if v_enr is not null and private.completion_blocker(new.user_id, v_course) is null then
    begin
      perform private.issue_certificate_core(v_enr, 'completion', null, null, null);
    exception when others then
      null; -- an exam or a lesson is never lost because a certificate could not be issued
    end;
  end if;
  return new;
end;
$$;
create trigger exam_attempts_auto_certificate after insert or update on public.exam_attempts
  for each row execute function private.auto_issue_certificate();
create trigger lesson_progress_auto_certificate after insert or update on public.lesson_progress
  for each row execute function private.auto_issue_certificate();

-- Trainees who met the requirements and have no valid completion certificate yet.
create or replace function public.certificate_eligible()
returns table (enrollment_id uuid, name_en text, course_ar text, course_en text, reg_no text)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not private.has_permission('certificates.manage') then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  return query
  select e.id, p.full_name_en, c.title_ar, c.title_en, coalesce(e.reg_no, e.trainee_code)
  from public.enrollments e
  join public.profiles p on p.id = e.user_id
  join public.course_groups g on g.id = e.group_id
  join public.courses c on c.id = g.course_id
  where e.status in ('confirmed', 'completed')
    and not exists (select 1 from public.certificate_designs d where d.course_id = c.id and not d.enabled)
    and not exists (select 1 from public.issued_certificates i
                    where i.enrollment_id = e.id and i.type = 'completion' and i.revoked_at is null)
    and private.completion_blocker(e.user_id, c.id) is null
  order by 2
  limit 500;
end;
$$;
revoke all on function public.certificate_eligible() from public, anon;
grant execute on function public.certificate_eligible() to authenticated;

-- Signatures, stamp and logo: private, seen only by the certificate manager and certificate holders.
do $$
declare
  v_manager text := 'bucket_id = ''certificate-assets'' and (select private.has_permission(''certificates.manage''))';
begin
  if to_regclass('storage.buckets') is null then
    return;
  end if;
  insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('certificate-assets', 'certificate-assets', false, 1048576, array['image/png', 'image/jpeg', 'image/webp'])
  on conflict (id) do update
    set public = excluded.public, file_size_limit = excluded.file_size_limit,
        allowed_mime_types = excluded.allowed_mime_types;
  execute format('create policy "certificate-assets: managers insert" on storage.objects
                  for insert to authenticated with check (%s)', v_manager);
  execute 'create policy "certificate-assets: read" on storage.objects for select to authenticated using (
             bucket_id = ''certificate-assets'' and (
               (select private.has_permission(''certificates.manage''))
               or exists (select 1 from public.issued_certificates c
                          join public.enrollments e on e.id = c.enrollment_id
                          where e.user_id = (select auth.uid()))))';
end $$;
