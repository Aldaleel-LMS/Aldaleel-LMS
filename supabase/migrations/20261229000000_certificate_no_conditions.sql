-- A certificate can be issued as soon as a registration is confirmed: lessons and exams are no
-- longer required. Automatic issue (certificate_designs.auto_issue) still happens when the course
-- is finished.
create or replace function private.issue_certificate_core(
  p_enrollment_id uuid, p_type text, p_holder_name_ar text, p_holder_name_en text, p_issuer uuid)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  v_enr     record;
  v_name_ar text;
  v_name_en text;
  v_id      uuid;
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
-- Every confirmed or completed registration with no valid completion certificate yet.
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
  order by 2
  limit 500;
end;
$$;
