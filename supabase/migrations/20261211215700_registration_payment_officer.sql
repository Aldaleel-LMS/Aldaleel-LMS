-- =============================================================================
-- Registration & Payment Officer (مسؤول التسجيل والتحصيل)
--
-- A new role, "registrar", built on the existing roles/permissions system:
--   * registrations.manage  handle registration requests, create trainee accounts,
--                           enroll trainees, edit a trainee's basic data
--   * payments.record       record money received and issue receipts
--   * receipts.void         void an issued receipt with a documented reason (admin only)
--
-- The officer writes only through the security-definer RPCs below, which check the
-- permission and the rules themselves. No table gains an insert/update/delete policy
-- for the officer, so direct API calls cannot go around the rules. Existing roles keep
-- every permission they had; the admin also receives the three new permissions.
--
-- Receipts are issued automatically for every approved payment, carry a unique
-- gapless number per year (RCPT-2026-000001), keep a snapshot of the names and
-- amounts, cannot be edited or deleted, and can only be voided by a holder of
-- receipts.void with a reason. Voiding marks the payment rejected so the balance
-- is corrected; the correction itself is a new payment with a new receipt.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Role and permissions
-- -----------------------------------------------------------------------------
alter table public.roles drop constraint roles_code_check;
alter table public.roles add constraint roles_code_check
  check (code in ('student', 'trainer', 'org_admin', 'admin', 'registrar'));

insert into public.roles (code, name_ar, name_en) values
  ('registrar', 'مسؤول التسجيل والتحصيل', 'Registration & Payment Officer')
on conflict (code) do nothing;

insert into public.permissions (code, module, description_ar, description_en) values
  ('registrations.manage', 'sales', 'إدارة طلبات التسجيل وإنشاء حسابات المتدربين وتسجيلهم في الدورات',
     'Handle registration requests, create trainee accounts and enroll trainees'),
  ('payments.record', 'sales', 'تسجيل المدفوعات المستلمة وإصدار الإيصالات',
     'Record received payments and issue receipts'),
  ('receipts.void', 'sales', 'إلغاء إيصال صادر مع توثيق السبب',
     'Void an issued receipt with a documented reason')
on conflict (code) do nothing;

insert into public.role_permissions (role_code, permission_code) values
  ('registrar', 'profile.update_own'),
  ('registrar', 'registrations.manage'),
  ('registrar', 'payments.record'),
  ('admin', 'registrations.manage'),
  ('admin', 'payments.record'),
  ('admin', 'receipts.void')
on conflict do nothing;

-- -----------------------------------------------------------------------------
-- Helpers
-- -----------------------------------------------------------------------------

-- A trainee account: holds the student role and no other role. The officer may only
-- see and change these, never staff, trainer or admin accounts.
create or replace function private.is_trainee_account(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.user_roles where user_id = p_user and role_code = 'student')
     and not exists (select 1 from public.user_roles where user_id = p_user and role_code <> 'student');
$$;
revoke all on function private.is_trainee_account(uuid) from public;
grant execute on function private.is_trainee_account(uuid) to authenticated, service_role;

create or replace function private.person_name(p_user uuid, p_locale text)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case when p_locale = 'en'
              then coalesce(nullif(p.full_name_en, ''), nullif(p.full_name_ar, ''), u.email::text)
              else coalesce(nullif(p.full_name_ar, ''), nullif(p.full_name_en, ''), u.email::text) end
  from public.profiles p left join auth.users u on u.id = p.id
  where p.id = p_user;
$$;
revoke all on function private.person_name(uuid, text) from public;

-- -----------------------------------------------------------------------------
-- Receipts
-- -----------------------------------------------------------------------------
create table private.receipt_counters (
  year     integer primary key,
  last_no  integer not null
);

create table public.payment_receipts (
  id                 uuid primary key default gen_random_uuid(),
  receipt_no         text not null unique,
  payment_id         uuid not null unique references public.payments (id) on delete restrict,
  enrollment_id      uuid not null references public.enrollments (id) on delete restrict,
  trainee_id         uuid not null references public.profiles (id) on delete restrict,
  course_id          uuid not null references public.courses (id) on delete restrict,
  group_id           uuid not null references public.course_groups (id) on delete restrict,
  -- Snapshot at issue time: a receipt never changes when names or prices change later.
  trainee_name_ar    text,
  trainee_name_en    text,
  course_title_ar    text not null,
  course_title_en    text not null,
  group_code         text not null,
  amount_due_lyd     numeric(12, 2),
  amount_paid_lyd    numeric(12, 2) not null check (amount_paid_lyd > 0),
  total_paid_lyd     numeric(12, 2) not null,
  balance_lyd        numeric(12, 2),
  method             text not null,
  reference          text,
  paid_on            date,
  issued_by          uuid references public.profiles (id) on delete set null,
  issued_by_name_ar  text,
  issued_by_name_en  text,
  issued_at          timestamptz not null default now(),
  status             text not null default 'valid' check (status in ('valid', 'voided')),
  voided_at          timestamptz,
  voided_by          uuid references public.profiles (id) on delete set null,
  void_reason        text check (char_length(void_reason) <= 1000),
  check ((status = 'valid' and voided_at is null and void_reason is null)
      or (status = 'voided' and voided_at is not null and char_length(btrim(void_reason)) >= 5))
);
create index payment_receipts_enrollment_idx on public.payment_receipts (enrollment_id);
create index payment_receipts_trainee_idx on public.payment_receipts (trainee_id, issued_at desc);
create index payment_receipts_issued_idx on public.payment_receipts (issued_at desc);
create index payment_receipts_course_idx on public.payment_receipts (course_id);
create index payment_receipts_group_idx on public.payment_receipts (group_id);
create index payment_receipts_issued_by_idx on public.payment_receipts (issued_by);
create index payment_receipts_voided_by_idx on public.payment_receipts (voided_by);

-- Next number for the year, under a row lock: gapless and never repeated.
create or replace function private.next_receipt_no()
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_year integer := extract(year from (now() at time zone 'Africa/Tripoli'))::integer;
  v_no   integer;
begin
  insert into private.receipt_counters as c (year, last_no) values (v_year, 1)
  on conflict (year) do update set last_no = c.last_no + 1
  returning last_no into v_no;
  return 'RCPT-' || v_year || '-' || lpad(v_no::text, 6, '0');
end;
$$;
revoke all on function private.next_receipt_no() from public;

-- Every payment that becomes approved gets exactly one receipt.
create or replace function private.issue_receipt()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_enr    public.enrollments%rowtype;
  v_group  public.course_groups%rowtype;
  v_course public.courses%rowtype;
  v_paid   numeric;
  v_actor  uuid := coalesce((select auth.uid()), new.reviewed_by, new.recorded_by);
begin
  if new.status <> 'approved' or (tg_op = 'UPDATE' and old.status = 'approved') then
    return null;
  end if;
  if exists (select 1 from public.payment_receipts where payment_id = new.id) then
    return null;
  end if;
  select * into v_enr from public.enrollments where id = new.enrollment_id;
  select * into v_group from public.course_groups where id = v_enr.group_id;
  select * into v_course from public.courses where id = v_group.course_id;
  select coalesce(sum(amount_lyd), 0) into v_paid from public.payments
   where enrollment_id = new.enrollment_id and status = 'approved';

  insert into public.payment_receipts (
    receipt_no, payment_id, enrollment_id, trainee_id, course_id, group_id,
    trainee_name_ar, trainee_name_en, course_title_ar, course_title_en, group_code,
    amount_due_lyd, amount_paid_lyd, total_paid_lyd, balance_lyd,
    method, reference, paid_on, issued_by, issued_by_name_ar, issued_by_name_en
  ) values (
    private.next_receipt_no(), new.id, v_enr.id, v_enr.user_id, v_course.id, v_group.id,
    private.person_name(v_enr.user_id, 'ar'), private.person_name(v_enr.user_id, 'en'),
    v_course.title_ar, v_course.title_en, v_group.code,
    v_enr.amount_due_lyd, new.amount_lyd, v_paid,
    case when v_enr.amount_due_lyd is null then null else greatest(v_enr.amount_due_lyd - v_paid, 0) end,
    new.method, new.reference, coalesce(new.paid_on, (now() at time zone 'Africa/Tripoli')::date),
    v_actor, private.person_name(v_actor, 'ar'), private.person_name(v_actor, 'en')
  );
  return null;
end;
$$;

create trigger payments_issue_receipt
  after insert or update of status on public.payments
  for each row execute function private.issue_receipt();

-- Receipts are immutable. The only change ever allowed is valid -> voided, with a
-- reason, by a holder of receipts.void. Nobody deletes a receipt.
create or replace function private.protect_receipt()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'Issued receipts cannot be deleted' using errcode = 'P0001', hint = 'receipt_immutable';
  end if;
  if old.status <> 'valid' or new.status <> 'voided'
     or (to_jsonb(new) - array['status', 'voided_at', 'voided_by', 'void_reason'])
        is distinct from (to_jsonb(old) - array['status', 'voided_at', 'voided_by', 'void_reason'])
  then
    raise exception 'Issued receipts cannot be changed' using errcode = 'P0001', hint = 'receipt_immutable';
  end if;
  if not private.has_permission('receipts.void') then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger payment_receipts_protect
  before update or delete on public.payment_receipts
  for each row execute function private.protect_receipt();

create trigger payment_receipts_audit
  after insert or update on public.payment_receipts
  for each row execute function private.audit_row('id');

-- A payment that has a valid receipt keeps its status until the receipt is voided.
create or replace function private.protect_receipted_payment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status is distinct from old.status
     and coalesce(current_setting('app.receipt_void', true), '') <> 'on'
     and exists (select 1 from public.payment_receipts r where r.payment_id = old.id and r.status = 'valid')
  then
    raise exception 'This payment has a receipt; void the receipt first'
      using errcode = 'P0001', hint = 'payment_has_receipt';
  end if;
  return new;
end;
$$;

create trigger payments_protect_receipted
  before update of status on public.payments
  for each row execute function private.protect_receipted_payment();

-- Registration requests and trainee details changes go to the audit log too.
create trigger registration_requests_audit
  after update of status, staff_note on public.registration_requests
  for each row execute function private.audit_row('id');
create trigger profiles_audit_identity
  after update of full_name_ar, full_name_en, phone on public.profiles
  for each row execute function private.audit_row('id');

-- -----------------------------------------------------------------------------
-- Payment status per enrollment (unpaid / partial / paid). Security invoker:
-- every reader sees only the enrollments RLS already lets them see.
-- -----------------------------------------------------------------------------
create or replace view public.enrollment_balances
with (security_invoker = true)
as
select
  e.id as enrollment_id,
  e.user_id,
  e.group_id,
  e.amount_due_lyd,
  coalesce(sum(p.amount_lyd) filter (where p.status = 'approved'), 0)::numeric(12, 2) as paid_lyd,
  case when e.amount_due_lyd is null then null
       else greatest(e.amount_due_lyd - coalesce(sum(p.amount_lyd) filter (where p.status = 'approved'), 0), 0)
  end::numeric(12, 2) as balance_lyd,
  case
    when coalesce(sum(p.amount_lyd) filter (where p.status = 'approved'), 0) = 0 then 'unpaid'
    when e.amount_due_lyd is not null
         and coalesce(sum(p.amount_lyd) filter (where p.status = 'approved'), 0) >= e.amount_due_lyd then 'paid'
    else 'partial'
  end as payment_status
from public.enrollments e
left join public.payments p on p.enrollment_id = e.id
group by e.id;

-- -----------------------------------------------------------------------------
-- Read access for the officer (select only; every write goes through the RPCs)
-- -----------------------------------------------------------------------------
create policy "enrollments: registrar reads" on public.enrollments
  for select to authenticated
  using ((select private.has_permission('registrations.manage'))
         or (select private.has_permission('payments.record')));

create policy "payments: registrar reads" on public.payments
  for select to authenticated
  using ((select private.has_permission('payments.record'))
         or (select private.has_permission('registrations.manage')));

create policy "course_groups: registrar reads" on public.course_groups
  for select to authenticated
  using ((select private.has_permission('registrations.manage')));

create policy "registration_requests: registrar reads" on public.registration_requests
  for select to authenticated
  using ((select private.has_permission('registrations.manage')));

create policy "profiles: registrar reads trainees" on public.profiles
  for select to authenticated
  using ((select private.has_permission('registrations.manage')) and private.is_trainee_account(id));

alter table public.payment_receipts enable row level security;
create policy "payment_receipts: read" on public.payment_receipts
  for select to authenticated
  using (trainee_id = (select auth.uid())
         or (select private.has_permission('payments.record'))
         or (select private.has_permission('receipts.void')));

revoke all on public.payment_receipts from anon, authenticated;
grant select on public.payment_receipts to authenticated;
revoke all on public.enrollment_balances from anon, authenticated;
grant select on public.enrollment_balances to authenticated;

-- -----------------------------------------------------------------------------
-- RPCs
-- -----------------------------------------------------------------------------

-- Counts only: no amounts, no revenue.
create or replace function public.registrar_dashboard()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not (private.has_permission('registrations.manage') or private.has_permission('payments.record')) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'new_requests', (select count(*) from public.registration_requests where status in ('new', 'contacted')),
    'pending_enrollments', (select count(*) from public.enrollments where status = 'pending'),
    'new_accounts', (select count(*) from public.profiles p
                      where private.is_trainee_account(p.id)
                        and not exists (select 1 from public.enrollments e where e.user_id = p.id)),
    'accepted', (select count(*) from public.registration_requests where status = 'converted')
              + (select count(*) from public.enrollments where status in ('confirmed', 'completed')),
    'rejected', (select count(*) from public.registration_requests where status = 'closed')
              + (select count(*) from public.enrollments where status = 'cancelled'),
    'trainees_enrolled', (select count(distinct user_id) from public.enrollments where status <> 'cancelled'),
    'payments_recorded', (select count(*) from public.payments where status = 'approved'),
    'payments_pending', (select count(*) from public.payments where status = 'pending'),
    'receipts_issued', (select count(*) from public.payment_receipts where status = 'valid'),
    'receipts_voided', (select count(*) from public.payment_receipts where status = 'voided')
  );
end;
$$;

-- Trainee accounts with their sign-in email. Staff accounts never appear.
create or replace function public.registrar_list_trainees(
  p_search text default null,
  p_without_enrollment boolean default false,
  p_id uuid default null,
  p_limit integer default 50,
  p_offset integer default 0
)
returns table (
  id uuid, email text, full_name_ar text, full_name_en text, phone text, is_active boolean,
  created_at timestamptz, active_enrollments integer, total bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not (private.has_permission('registrations.manage') or private.has_permission('payments.record')) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  return query
  with matched as (
    select p.id, u.email::text as email, p.full_name_ar, p.full_name_en, p.phone, p.is_active, p.created_at,
           (select count(*)::int from public.enrollments e where e.user_id = p.id and e.status <> 'cancelled') as active
    from public.profiles p join auth.users u on u.id = p.id
    where private.is_trainee_account(p.id)
      and (p_id is null or p.id = p_id)
      and (p_search is null or p_search = ''
           or u.email ilike '%' || p_search || '%'
           or p.full_name_ar ilike '%' || p_search || '%'
           or p.full_name_en ilike '%' || p_search || '%'
           or p.phone ilike '%' || p_search || '%')
  )
  select m.id, m.email, m.full_name_ar, m.full_name_en, m.phone, m.is_active, m.created_at, m.active,
         count(*) over ()
  from matched m
  where not p_without_enrollment
     or not exists (select 1 from public.enrollments e where e.user_id = m.id)
  order by m.created_at desc
  limit least(greatest(p_limit, 1), 200) offset greatest(p_offset, 0);
end;
$$;

-- Basic data of a trainee account (never a staff account, never the email or roles).
create or replace function public.registrar_update_trainee(
  p_user uuid, p_full_name_ar text, p_full_name_en text, p_phone text
) returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.has_permission('registrations.manage') then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if not private.is_trainee_account(p_user) then
    raise exception 'Only trainee accounts can be edited here' using errcode = 'P0001', hint = 'not_trainee';
  end if;
  update public.profiles
     set full_name_ar = nullif(btrim(p_full_name_ar), ''),
         full_name_en = nullif(btrim(p_full_name_en), ''),
         phone = nullif(btrim(p_phone), '')
   where id = p_user;
end;
$$;

-- Enroll a trainee in an open group. The fee is the published price, exactly as when
-- trainees enroll themselves; the officer cannot set or change it.
create or replace function public.registrar_enroll(
  p_user uuid, p_group uuid, p_request uuid default null, p_note text default null
) returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_group  public.course_groups%rowtype;
  v_amount numeric;
  v_id     uuid;
begin
  if not private.has_permission('registrations.manage') then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if not private.is_trainee_account(p_user) then
    raise exception 'Only trainee accounts can be enrolled here' using errcode = 'P0001', hint = 'not_trainee';
  end if;
  select * into v_group from public.course_groups where id = p_group;
  if not found or v_group.status <> 'open' then
    raise exception 'This group is not open for enrollment' using errcode = 'P0001', hint = 'group_closed';
  end if;
  if exists (select 1 from public.enrollments
             where user_id = p_user and group_id = p_group and status <> 'cancelled') then
    raise exception 'Already enrolled' using errcode = 'P0001', hint = 'already_enrolled';
  end if;

  select p.amount_lyd into v_amount
  from public.course_pricing p
  where p.course_id = v_group.course_id and p.is_published
    and (p.valid_from is null or p.valid_from <= current_date)
    and (p.valid_to is null or p.valid_to >= current_date)
    and (p.delivery_option_id = v_group.delivery_option_id or p.delivery_option_id is null)
  order by (p.delivery_option_id is null), p.amount_lyd
  limit 1;

  insert into public.enrollments (user_id, group_id, amount_due_lyd, staff_note, created_by)
  values (p_user, p_group, v_amount, nullif(left(btrim(coalesce(p_note, '')), 2000), ''), (select auth.uid()))
  returning id into v_id;

  if p_request is not null then
    update public.registration_requests
       set status = 'converted', user_id = coalesce(user_id, p_user)
     where id = p_request and status <> 'converted';
  end if;
  return v_id;
end;
$$;

-- Accept (confirm) or reject (cancel) a pending enrollment request.
create or replace function public.registrar_decide_enrollment(
  p_enrollment uuid, p_decision text, p_note text default null
) returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_enr public.enrollments%rowtype;
begin
  if not private.has_permission('registrations.manage') then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if p_decision not in ('confirmed', 'cancelled') then
    raise exception 'Invalid decision' using errcode = '22023';
  end if;
  select * into v_enr from public.enrollments where id = p_enrollment for update;
  if not found or v_enr.status <> 'pending' then
    raise exception 'Only pending requests can be decided' using errcode = 'P0001', hint = 'not_pending';
  end if;
  if p_decision = 'cancelled' and nullif(btrim(coalesce(p_note, '')), '') is null then
    raise exception 'A reason is required' using errcode = 'P0001', hint = 'reason_required';
  end if;
  update public.enrollments
     set status = p_decision,
         staff_note = coalesce(nullif(left(btrim(coalesce(p_note, '')), 2000), ''), staff_note)
   where id = p_enrollment;
end;
$$;

-- Status and note of a registration request from the public form.
-- new -> contacted (under review) -> converted (accepted) / closed (rejected).
create or replace function public.registrar_handle_request(
  p_request uuid, p_status text, p_note text default null
) returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.has_permission('registrations.manage') then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if p_status not in ('new', 'contacted', 'converted', 'closed') then
    raise exception 'Invalid status' using errcode = '22023';
  end if;
  if p_status = 'closed' and nullif(btrim(coalesce(p_note, '')), '') is null then
    raise exception 'A reason is required' using errcode = 'P0001', hint = 'reason_required';
  end if;
  update public.registration_requests
     set status = p_status,
         staff_note = coalesce(nullif(left(btrim(coalesce(p_note, '')), 2000), ''), staff_note)
   where id = p_request;
  if not found then
    raise exception 'Request not found' using errcode = 'P0002';
  end if;
end;
$$;

-- Money actually received: recorded as approved, which issues the receipt.
create or replace function public.registrar_record_payment(
  p_enrollment uuid, p_amount numeric, p_method text, p_paid_on date,
  p_reference text default null, p_note text default null
) returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_enr     public.enrollments%rowtype;
  v_paid    numeric;
  v_payment uuid;
begin
  if not private.has_permission('payments.record') then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  select * into v_enr from public.enrollments where id = p_enrollment for update;
  if not found or v_enr.status = 'cancelled' then
    raise exception 'A payment needs an active enrollment' using errcode = 'P0001', hint = 'no_enrollment';
  end if;
  if v_enr.amount_due_lyd is null then
    raise exception 'The fee for this enrollment is not set' using errcode = 'P0001', hint = 'fee_not_set';
  end if;
  if p_amount is null or p_amount <= 0 then
    raise exception 'Invalid amount' using errcode = 'P0001', hint = 'invalid_amount';
  end if;
  if p_method not in ('cash', 'bank_transfer') then
    raise exception 'Invalid method' using errcode = '22023';
  end if;
  if p_paid_on is null or p_paid_on > (now() at time zone 'Africa/Tripoli')::date then
    raise exception 'Invalid payment date' using errcode = 'P0001', hint = 'invalid_date';
  end if;
  select coalesce(sum(amount_lyd), 0) into v_paid from public.payments
   where enrollment_id = p_enrollment and status = 'approved';
  if v_paid + p_amount > v_enr.amount_due_lyd then
    raise exception 'The amount is more than the balance' using errcode = 'P0001', hint = 'over_balance';
  end if;

  insert into public.payments (enrollment_id, amount_lyd, method, provider, reference, paid_on, payer_note, status, recorded_by)
  values (p_enrollment, p_amount, p_method, 'manual',
          nullif(left(btrim(coalesce(p_reference, '')), 120), ''), p_paid_on,
          nullif(left(btrim(coalesce(p_note, '')), 1000), ''), 'approved', (select auth.uid()))
  returning id into v_payment;

  return (select r.id from public.payment_receipts r where r.payment_id = v_payment);
end;
$$;

-- A bank transfer the trainee reported, confirmed once the money is seen in the account.
create or replace function public.registrar_confirm_payment(p_payment uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pay  public.payments%rowtype;
  v_enr  public.enrollments%rowtype;
  v_paid numeric;
begin
  if not private.has_permission('payments.record') then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  select * into v_pay from public.payments where id = p_payment for update;
  if not found or v_pay.status <> 'pending' then
    raise exception 'Only pending payments can be confirmed' using errcode = 'P0001', hint = 'not_pending';
  end if;
  select * into v_enr from public.enrollments where id = v_pay.enrollment_id for update;
  if v_enr.status = 'cancelled' then
    raise exception 'A payment needs an active enrollment' using errcode = 'P0001', hint = 'no_enrollment';
  end if;
  if v_enr.amount_due_lyd is null then
    raise exception 'The fee for this enrollment is not set' using errcode = 'P0001', hint = 'fee_not_set';
  end if;
  select coalesce(sum(amount_lyd), 0) into v_paid from public.payments
   where enrollment_id = v_enr.id and status = 'approved';
  if v_paid + v_pay.amount_lyd > v_enr.amount_due_lyd then
    raise exception 'The amount is more than the balance' using errcode = 'P0001', hint = 'over_balance';
  end if;
  update public.payments set status = 'approved' where id = p_payment;
  return (select r.id from public.payment_receipts r where r.payment_id = p_payment);
end;
$$;

-- Documented correction: void a receipt (admin), which also marks its payment
-- rejected so the trainee's balance is right again.
create or replace function public.void_receipt(p_receipt uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_rec public.payment_receipts%rowtype;
begin
  if not private.has_permission('receipts.void') then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if char_length(btrim(coalesce(p_reason, ''))) < 5 then
    raise exception 'A reason is required' using errcode = 'P0001', hint = 'reason_required';
  end if;
  select * into v_rec from public.payment_receipts where id = p_receipt for update;
  if not found or v_rec.status <> 'valid' then
    raise exception 'Only a valid receipt can be voided' using errcode = 'P0001', hint = 'not_valid';
  end if;
  update public.payment_receipts
     set status = 'voided', voided_at = now(), voided_by = (select auth.uid()),
         void_reason = left(btrim(p_reason), 1000)
   where id = p_receipt;
  perform set_config('app.receipt_void', 'on', true);
  update public.payments
     set status = 'rejected',
         review_note = left('Receipt ' || v_rec.receipt_no || ' voided: ' || btrim(p_reason), 1000)
   where id = v_rec.payment_id;
  perform set_config('app.receipt_void', 'off', true);
end;
$$;

revoke all on function public.registrar_dashboard() from public;
revoke all on function public.registrar_list_trainees(text, boolean, uuid, integer, integer) from public;
revoke all on function public.registrar_update_trainee(uuid, text, text, text) from public;
revoke all on function public.registrar_enroll(uuid, uuid, uuid, text) from public;
revoke all on function public.registrar_decide_enrollment(uuid, text, text) from public;
revoke all on function public.registrar_handle_request(uuid, text, text) from public;
revoke all on function public.registrar_record_payment(uuid, numeric, text, date, text, text) from public;
revoke all on function public.registrar_confirm_payment(uuid) from public;
revoke all on function public.void_receipt(uuid, text) from public;
grant execute on function public.registrar_dashboard() to authenticated;
grant execute on function public.registrar_list_trainees(text, boolean, uuid, integer, integer) to authenticated;
grant execute on function public.registrar_update_trainee(uuid, text, text, text) to authenticated;
grant execute on function public.registrar_enroll(uuid, uuid, uuid, text) to authenticated;
grant execute on function public.registrar_decide_enrollment(uuid, text, text) to authenticated;
grant execute on function public.registrar_handle_request(uuid, text, text) to authenticated;
grant execute on function public.registrar_record_payment(uuid, numeric, text, date, text, text) to authenticated;
grant execute on function public.registrar_confirm_payment(uuid) to authenticated;
grant execute on function public.void_receipt(uuid, text) to authenticated;
