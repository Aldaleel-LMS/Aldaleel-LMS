-- Stage 2 of the numbering system: every certificate gets the company's serial DR-course-sequence
-- when it is actually issued. A number is never edited or given again; a replacement gets a new
-- number linked to the certificate it replaces.
alter table public.issued_certificates
  add column cert_no text,
  add column reg_no text,
  add column trainer_id uuid references public.profiles (id) on delete set null,
  add column trainer_name text,
  add column replaces_id uuid references public.issued_certificates (id) on delete set null;
alter table public.issued_certificates add constraint issued_certificates_cert_no_key unique (cert_no);
alter table public.issued_certificates add constraint issued_certificates_replaces_id_key unique (replaces_id);
create index issued_certificates_trainer_idx on public.issued_certificates (trainer_id);

create or replace function private.number_certificate()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  v record;
begin
  if tg_op = 'UPDATE' then
    new.cert_no := old.cert_no;
    new.reg_no := old.reg_no;
    new.trainer_name := old.trainer_name;
    new.replaces_id := coalesce(old.replaces_id, new.replaces_id);
    return new;
  end if;
  select c.code, coalesce(e.reg_no, e.trainee_code) as reg, e.trainer_id into v
    from public.enrollments e
    join public.course_groups g on g.id = e.group_id
    join public.courses c on c.id = g.course_id
   where e.id = new.enrollment_id;
  new.cert_no := private.next_serial('DR-' || v.code, 6);
  new.reg_no := v.reg;
  new.trainer_id := v.trainer_id;
  new.trainer_name := private.person_name(v.trainer_id, 'en');
  return new;
end;
$$;
create trigger issued_certificates_number before insert or update on public.issued_certificates
  for each row execute function private.number_certificate();

create or replace function public.replace_certificate(p_certificate_id uuid, p_reason text, p_holder_name text)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  v   record;
  v_id uuid;
begin
  if not private.has_permission('certificates.manage') then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  select enrollment_id, type into v from public.issued_certificates where id = p_certificate_id;
  -- Both run in this one transaction: if the new one cannot be issued, the old one stays valid.
  perform public.revoke_certificate(p_certificate_id, p_reason);
  v_id := public.issue_certificate(v.enrollment_id, v.type, p_holder_name, p_holder_name);
  update public.issued_certificates set replaces_id = p_certificate_id where id = v_id;
  return v_id;
end;
$$;
revoke all on function public.replace_certificate(uuid, text, text) from public, anon;
grant execute on function public.replace_certificate(uuid, text, text) to authenticated;

-- The public check also accepts the serial number, and says which certificate replaced this one.
drop function public.verify_certificate(text);
create function public.verify_certificate(p_code text)
returns table (
  holder_name_ar text, holder_name_en text, course_title_ar text, course_title_en text,
  type text, issued_at timestamptz, revoked_at timestamptz, cert_no text, replaced_by text
)
language sql stable security definer set search_path = ''
as $$
  select c.holder_name_ar, c.holder_name_en, c.course_title_ar, c.course_title_en,
         c.type, c.issued_at, c.revoked_at, c.cert_no,
         (select n.cert_no from public.issued_certificates n where n.replaces_id = c.id)
  from public.issued_certificates c
  cross join (select upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g')) as v) k
  where char_length(coalesce(p_code, '')) <= 64
    and (c.verification_code = k.v or replace(c.cert_no, '-', '') = k.v);
$$;
revoke all on function public.verify_certificate(text) from public;
grant execute on function public.verify_certificate(text) to anon, authenticated;
