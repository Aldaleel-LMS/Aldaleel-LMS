-- =============================================================================
-- 0011 · Certificates and public verification (phase 7)
--
-- Rules:
--   * Certificates are issued by Aldaleel Raqamee, not by PMI. Staff with
--     certificates.manage issue them by hand (plan decision 7); the system only
--     shows attendance, lesson progress and the final exam result to help.
--   * Nobody writes the table directly. Issuing and revoking go through checked
--     functions that snapshot the holder's name and the course title, so later
--     edits never change an issued certificate.
--   * The verification code is random (16 characters, 80 bits) and unique.
--     The public check returns the name, course, type, date and status only.
--   * A revoked certificate stays on record and shows as revoked with its date.
-- =============================================================================

create table public.issued_certificates (
  id                 uuid primary key default gen_random_uuid(),
  enrollment_id      uuid not null references public.enrollments (id) on delete restrict,
  type               text not null check (type in ('completion', 'attendance')),
  verification_code  text not null unique check (verification_code ~ '^[A-HJ-NP-Z2-9]{16}$'),
  holder_name_ar     text check (char_length(holder_name_ar) <= 120),
  holder_name_en     text check (char_length(holder_name_en) <= 120),
  course_title_ar    text not null check (char_length(course_title_ar) <= 200),
  course_title_en    text not null check (char_length(course_title_en) <= 200),
  duration_hours     integer check (duration_hours between 0 and 10000),
  issued_at          timestamptz not null default now(),
  issued_by          uuid references public.profiles (id) on delete set null,
  revoked_at         timestamptz,
  revoked_by         uuid references public.profiles (id) on delete set null,
  revoke_reason      text check (char_length(revoke_reason) <= 500),
  check (holder_name_ar is not null or holder_name_en is not null),
  check ((revoked_at is null and revoked_by is null and revoke_reason is null)
      or (revoked_at is not null and revoke_reason is not null))
);
-- One valid certificate of each type per enrollment.
create unique index issued_certificates_one_valid_idx on public.issued_certificates (enrollment_id, type)
  where revoked_at is null;
create index issued_certificates_enrollment_idx on public.issued_certificates (enrollment_id);
create index issued_certificates_issued_by_idx on public.issued_certificates (issued_by);
create index issued_certificates_revoked_by_idx on public.issued_certificates (revoked_by);

create trigger issued_certificates_audit after insert or update or delete on public.issued_certificates
  for each row execute function private.audit_row('id');

alter table public.issued_certificates enable row level security;

create policy "issued_certificates: read" on public.issued_certificates
  for select to authenticated
  using (private.owns_enrollment(enrollment_id) or (select private.has_permission('certificates.manage')));

revoke all on public.issued_certificates from anon, authenticated;
grant select on public.issued_certificates to authenticated;

-- -----------------------------------------------------------------------------
-- Helpers
-- -----------------------------------------------------------------------------

-- 16 characters from a 32-letter alphabet without 0/O/1/I. Each character uses
-- the first byte of a fresh gen_random_uuid() (fully random; 256 % 32 = 0, so
-- there is no bias).
create or replace function private.new_verification_code()
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_code text;
begin
  loop
    v_code := '';
    for i in 1..16 loop
      v_code := v_code || substr(v_alphabet, (get_byte(uuid_send(gen_random_uuid()), 0) % 32) + 1, 1);
    end loop;
    exit when not exists (select 1 from public.issued_certificates c where c.verification_code = v_code);
  end loop;
  return v_code;
end;
$$;
revoke all on function private.new_verification_code() from public;

-- -----------------------------------------------------------------------------
-- Issue and revoke
-- -----------------------------------------------------------------------------
create or replace function public.issue_certificate(
  p_enrollment_id uuid,
  p_type text,
  p_holder_name_ar text default null,
  p_holder_name_en text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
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
         c.title_ar, c.title_en, c.duration_hours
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

create or replace function public.revoke_certificate(p_certificate_id uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid    uuid := (select auth.uid());
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
begin
  if v_uid is null or not private.has_permission('certificates.manage') then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if v_reason is null or char_length(v_reason) > 500 then
    raise exception 'A reason is required to revoke a certificate'
      using errcode = 'P0001', hint = 'revoke_reason_required';
  end if;
  update public.issued_certificates
     set revoked_at = now(), revoked_by = v_uid, revoke_reason = v_reason
   where id = p_certificate_id and revoked_at is null;
  if not found then
    raise exception 'The certificate does not exist or is already revoked'
      using errcode = 'P0001', hint = 'certificate_revoked';
  end if;
end;
$$;

-- -----------------------------------------------------------------------------
-- Public verification: the minimum only, never the reason or internal ids.
-- Input is normalised (case, spaces and dashes ignored).
-- -----------------------------------------------------------------------------
create or replace function public.verify_certificate(p_code text)
returns table (
  holder_name_ar text, holder_name_en text, course_title_ar text, course_title_en text,
  type text, issued_at timestamptz, revoked_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select c.holder_name_ar, c.holder_name_en, c.course_title_ar, c.course_title_en,
         c.type, c.issued_at, c.revoked_at
  from public.issued_certificates c
  where c.verification_code = upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'))
    and char_length(coalesce(p_code, '')) <= 64;
$$;

revoke all on function public.issue_certificate(uuid, text, text, text),
                       public.revoke_certificate(uuid, text),
                       public.verify_certificate(text) from public;
grant execute on function public.issue_certificate(uuid, text, text, text),
                          public.revoke_certificate(uuid, text) to authenticated;
grant execute on function public.verify_certificate(text) to anon, authenticated;
