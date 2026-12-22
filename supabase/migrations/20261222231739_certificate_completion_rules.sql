-- Phase 1/2 policy (approved by the owner on 2026-12-22): a completion certificate can only be issued
-- when the trainee finished every lesson of the course and passed the course's published final exam
-- with at least 70%. Checked on the server inside issue_certificate. Attendance certificates are unchanged.
-- Only the function body changes (create or replace); no table or data is touched.
create or replace function public.issue_certificate(
  p_enrollment_id uuid, p_type text,
  p_holder_name_ar text default null, p_holder_name_en text default null)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid     uuid := (select auth.uid());
  v_enr     record;
  v_name_ar text;
  v_name_en text;
  v_id      uuid;
begin
  if v_uid is null or not private.has_permission('certificates.manage') then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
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

  if p_type = 'completion' then
    -- Every lesson of the course is completed (and the course has lessons).
    if not exists (
         select 1 from public.lessons l
         join public.course_modules m on m.id = l.module_id
         where m.course_id = v_enr.course_id)
       or exists (
         select 1 from public.lessons l
         join public.course_modules m on m.id = l.module_id
         where m.course_id = v_enr.course_id
           and not exists (
             select 1 from public.lesson_progress lp
             where lp.lesson_id = l.id and lp.user_id = v_enr.user_id and lp.completed_at is not null))
    then
      raise exception 'The trainee has not completed all lessons of the course'
        using errcode = 'P0001', hint = 'certificate_requirements_unmet';
    end if;
    -- A submitted attempt of the course's published final exam scored at least 70%.
    if not exists (
         select 1 from public.exam_attempts a
         join public.exams x on x.id = a.exam_id
         where a.user_id = v_enr.user_id
           and x.course_id = v_enr.course_id
           and x.type = 'final' and x.status = 'published'
           and a.status = 'submitted' and a.passed is true and a.score >= 70)
    then
      raise exception 'The trainee has not passed the final exam with at least 70 percent'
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
          v_enr.title_ar, v_enr.title_en, v_enr.duration_hours, v_uid)
  returning id into v_id;

  insert into public.notifications (user_id, kind, title_ar, title_en, body_ar, body_en, link)
  values (v_enr.user_id, 'certificate_issued',
          'صدرت لك شهادة', 'A certificate was issued to you',
          v_enr.title_ar, v_enr.title_en, '/learn/certificates/' || v_id);
  return v_id;
end;
$$;
