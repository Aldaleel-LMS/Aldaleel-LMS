-- =============================================================================
-- Registration & payments, second step (the owner's full brief of 2026-12-11)
--
-- Builds on 20261211215700_registration_payment_officer without new tables:
--   * duplicate check on BOTH email and phone before an account is created
--   * course -> group choice with each group's state (open / full / closed)
--   * enrollment, payment and receipt lists with search (name, phone, email,
--     course, group, receipt number) and who did each step and when
--   * dashboard totals: trainees, enrollments, new trainees, amounts due /
--     collected / remaining, full and partial payments, by course and by group
--   * receipts also carry the payment note and, for a correction, the receipt
--     they replace
--   * an approved payment is never deleted or edited; a correction is an admin
--     step that voids the original receipt (kept, marked voided, with the reason)
--     and records the corrected payment linked to the original
--
-- Additive only: two nullable columns on payment_receipts, one on payments, new
-- functions and two protective triggers. No data is changed or removed.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Columns
-- -----------------------------------------------------------------------------
alter table public.payments
  add column corrects_payment_id uuid references public.payments (id) on delete restrict;
create index payments_corrects_idx on public.payments (corrects_payment_id);

alter table public.payment_receipts
  add column notes text check (char_length(notes) <= 1000),
  add column replaces_receipt_id uuid references public.payment_receipts (id) on delete restrict;
create index payment_receipts_replaces_idx on public.payment_receipts (replaces_receipt_id);

-- -----------------------------------------------------------------------------
-- Helpers
-- -----------------------------------------------------------------------------
-- Comparable form of a phone number: digits only, last 9 (091 234 5678,
-- +218 91 234 5678 and 00218912345678 are the same number).
create or replace function private.phone_key(p_phone text)
returns text
language sql
immutable
set search_path = ''
as $$
  select nullif(right(regexp_replace(coalesce(p_phone, ''), '\D', '', 'g'), 9), '');
$$;
revoke all on function private.phone_key(text) from public;

-- The published price of a group, exactly as registrar_enroll and self-enrollment pick it.
create or replace function private.group_fee(p_group uuid)
returns numeric
language sql
stable
security definer
set search_path = ''
as $$
  select p.amount_lyd
  from public.course_groups g
  join public.course_pricing p on p.course_id = g.course_id
  where g.id = p_group and p.is_published
    and (p.valid_from is null or p.valid_from <= current_date)
    and (p.valid_to is null or p.valid_to >= current_date)
    and (p.delivery_option_id = g.delivery_option_id or p.delivery_option_id is null)
  order by (p.delivery_option_id is null), p.amount_lyd
  limit 1;
$$;
revoke all on function private.group_fee(uuid) from public;

-- open / full / closed, as the officer sees a group.
create or replace function private.group_state(p_status text, p_capacity integer, p_taken bigint)
returns text
language sql
immutable
set search_path = ''
as $$
  select case when p_status <> 'open' then 'closed'
              when p_taken >= p_capacity then 'full'
              else 'open' end;
$$;
revoke all on function private.group_state(text, integer, bigint) from public;

-- -----------------------------------------------------------------------------
-- Approved payments are final: never deleted, amounts never edited.
-- -----------------------------------------------------------------------------
create or replace function private.protect_approved_payment()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    if old.status = 'approved' then
      raise exception 'Approved payments cannot be deleted' using errcode = 'P0001', hint = 'payment_final';
    end if;
    return old;
  end if;
  if old.status = 'approved' and (
       new.amount_lyd is distinct from old.amount_lyd
    or new.enrollment_id is distinct from old.enrollment_id
    or new.method is distinct from old.method
    or new.paid_on is distinct from old.paid_on
    or new.reference is distinct from old.reference
    or new.corrects_payment_id is distinct from old.corrects_payment_id) then
    raise exception 'Approved payments cannot be changed' using errcode = 'P0001', hint = 'payment_final';
  end if;
  return new;
end;
$$;

create trigger payments_protect_approved
  before update or delete on public.payments
  for each row execute function private.protect_approved_payment();

-- -----------------------------------------------------------------------------
-- Receipt issue: now also the payment note and the receipt a correction replaces.
-- -----------------------------------------------------------------------------
create or replace function private.issue_receipt()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_enr     public.enrollments%rowtype;
  v_group   public.course_groups%rowtype;
  v_course  public.courses%rowtype;
  v_paid    numeric;
  v_actor   uuid := coalesce((select auth.uid()), new.reviewed_by, new.recorded_by);
  v_replace uuid;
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
  if new.corrects_payment_id is not null then
    select r.id into v_replace from public.payment_receipts r where r.payment_id = new.corrects_payment_id;
  end if;

  insert into public.payment_receipts (
    receipt_no, payment_id, enrollment_id, trainee_id, course_id, group_id,
    trainee_name_ar, trainee_name_en, course_title_ar, course_title_en, group_code,
    amount_due_lyd, amount_paid_lyd, total_paid_lyd, balance_lyd,
    method, reference, paid_on, issued_by, issued_by_name_ar, issued_by_name_en,
    notes, replaces_receipt_id
  ) values (
    private.next_receipt_no(), new.id, v_enr.id, v_enr.user_id, v_course.id, v_group.id,
    private.person_name(v_enr.user_id, 'ar'), private.person_name(v_enr.user_id, 'en'),
    v_course.title_ar, v_course.title_en, v_group.code,
    v_enr.amount_due_lyd, new.amount_lyd, v_paid,
    case when v_enr.amount_due_lyd is null then null else greatest(v_enr.amount_due_lyd - v_paid, 0) end,
    new.method, new.reference, coalesce(new.paid_on, (now() at time zone 'Africa/Tripoli')::date),
    v_actor, private.person_name(v_actor, 'ar'), private.person_name(v_actor, 'en'),
    new.payer_note, v_replace
  );
  return null;
end;
$$;

-- -----------------------------------------------------------------------------
-- Duplicate check before an account is created: every account whose email or
-- phone matches. Staff accounts are reported only as "taken", without details.
-- -----------------------------------------------------------------------------
create or replace function public.registrar_find_accounts(p_email text, p_phone text default null)
returns table (
  id uuid, email text, full_name_ar text, full_name_en text, phone text,
  is_trainee boolean, match_email boolean, match_phone boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_phone text := private.phone_key(p_phone);
begin
  if not private.has_permission('registrations.manage') then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  return query
  select case when t.trainee then t.id end,
         case when t.trainee then t.email end,
         case when t.trainee then t.full_name_ar end,
         case when t.trainee then t.full_name_en end,
         case when t.trainee then t.phone end,
         t.trainee, t.m_email, t.m_phone
  from (
    select p.id, u.email::text as email, p.full_name_ar, p.full_name_en, p.phone,
           private.is_trainee_account(p.id) as trainee,
           (v_email <> '' and lower(u.email) = v_email) as m_email,
           (v_phone is not null and private.phone_key(p.phone) = v_phone) as m_phone
    from public.profiles p join auth.users u on u.id = p.id
    where (v_email <> '' and lower(u.email) = v_email)
       or (v_phone is not null and private.phone_key(p.phone) = v_phone)
  ) t
  order by t.trainee desc, t.m_email desc
  limit 10;
end;
$$;

-- -----------------------------------------------------------------------------
-- Courses and groups with seats, state and the published fee.
-- -----------------------------------------------------------------------------
create or replace function public.registrar_groups(p_course uuid default null, p_search text default null)
returns table (
  id uuid, course_id uuid, course_title_ar text, course_title_en text, course_slug text,
  code text, starts_on date, ends_on date, capacity integer, taken bigint, status text, state text,
  fee_lyd numeric, enrollments bigint, paid_full bigint, paid_partial bigint, unpaid bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_q text := nullif(btrim(coalesce(p_search, '')), '');
begin
  if not (private.has_permission('registrations.manage') or private.has_permission('payments.record')) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  return query
  select g.id, c.id, c.title_ar, c.title_en, c.slug, g.code, g.starts_on, g.ends_on, g.capacity,
         coalesce(s.taken, 0), g.status,
         private.group_state(g.status, g.capacity, coalesce(s.taken, 0)),
         private.group_fee(g.id),
         coalesce(s.taken, 0), coalesce(s.full, 0), coalesce(s.partial, 0), coalesce(s.unpaid, 0)
  from public.course_groups g
  join public.courses c on c.id = g.course_id
  left join lateral (
    select count(*) as taken,
           count(*) filter (where b.payment_status = 'paid') as full,
           count(*) filter (where b.payment_status = 'partial') as partial,
           count(*) filter (where b.payment_status = 'unpaid') as unpaid
    from public.enrollment_balances b
    join public.enrollments e on e.id = b.enrollment_id
    where e.group_id = g.id and e.status <> 'cancelled'
  ) s on true
  where g.status <> 'draft'
    and (p_course is null or g.course_id = p_course)
    and (v_q is null or g.code ilike '%' || v_q || '%'
         or c.title_ar ilike '%' || v_q || '%' or c.title_en ilike '%' || v_q || '%')
  order by c.sort_order nulls last, c.title_ar, (g.status = 'open') desc, g.starts_on nulls last, g.code;
end;
$$;

-- -----------------------------------------------------------------------------
-- Enrollments with the trainee, course, group, balance, and who registered them.
-- -----------------------------------------------------------------------------
create or replace function public.registrar_list_enrollments(
  p_search text default null,
  p_course uuid default null,
  p_group uuid default null,
  p_status text default null,
  p_payment_status text default null,
  p_limit integer default 50,
  p_offset integer default 0
)
returns table (
  id uuid, user_id uuid, trainee_name_ar text, trainee_name_en text, email text, phone text,
  course_id uuid, course_title_ar text, course_title_en text, group_id uuid, group_code text,
  status text, created_at timestamptz, self_registered boolean,
  registered_by_ar text, registered_by_en text,
  amount_due_lyd numeric, paid_lyd numeric, balance_lyd numeric, payment_status text, total bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_q text := nullif(btrim(coalesce(p_search, '')), '');
  v_phone text := private.phone_key(p_search);
begin
  if not (private.has_permission('registrations.manage') or private.has_permission('payments.record')) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  return query
  select e.id, e.user_id, p.full_name_ar, p.full_name_en, u.email::text, p.phone,
         c.id, c.title_ar, c.title_en, g.id, g.code,
         e.status, e.created_at, (e.created_by is null or e.created_by = e.user_id),
         case when e.created_by is null or e.created_by = e.user_id then null
              else private.person_name(e.created_by, 'ar') end,
         case when e.created_by is null or e.created_by = e.user_id then null
              else private.person_name(e.created_by, 'en') end,
         b.amount_due_lyd, b.paid_lyd, b.balance_lyd, b.payment_status,
         count(*) over ()
  from public.enrollments e
  join public.profiles p on p.id = e.user_id
  join auth.users u on u.id = e.user_id
  join public.course_groups g on g.id = e.group_id
  join public.courses c on c.id = g.course_id
  join public.enrollment_balances b on b.enrollment_id = e.id
  where (p_course is null or c.id = p_course)
    and (p_group is null or g.id = p_group)
    and (p_status is null or p_status = '' or e.status = p_status
         or (p_status = 'active' and e.status <> 'cancelled'))
    and (p_payment_status is null or p_payment_status = '' or b.payment_status = p_payment_status)
    and (v_q is null
         or p.full_name_ar ilike '%' || v_q || '%' or p.full_name_en ilike '%' || v_q || '%'
         or u.email ilike '%' || v_q || '%'
         or (v_phone is not null and length(v_phone) >= 6 and private.phone_key(p.phone) like '%' || v_phone || '%')
         or p.phone ilike '%' || v_q || '%'
         or c.title_ar ilike '%' || v_q || '%' or c.title_en ilike '%' || v_q || '%'
         or g.code ilike '%' || v_q || '%')
  order by e.created_at desc
  limit least(greatest(p_limit, 1), 200) offset greatest(p_offset, 0);
end;
$$;

-- -----------------------------------------------------------------------------
-- Payment history with receipt, who recorded and who approved.
-- -----------------------------------------------------------------------------
create or replace function public.registrar_list_payments(
  p_search text default null,
  p_status text default null,
  p_enrollment uuid default null,
  p_limit integer default 50,
  p_offset integer default 0
)
returns table (
  id uuid, enrollment_id uuid, user_id uuid, trainee_name_ar text, trainee_name_en text,
  email text, phone text, course_title_ar text, course_title_en text, group_code text,
  amount_lyd numeric, method text, reference text, paid_on date, note text, status text,
  review_note text, created_at timestamptz, reviewed_at timestamptz,
  recorded_by_ar text, recorded_by_en text, approved_by_ar text, approved_by_en text,
  receipt_id uuid, receipt_no text, receipt_status text, corrects_payment_id uuid, total bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_q text := nullif(btrim(coalesce(p_search, '')), '');
  v_phone text := private.phone_key(p_search);
begin
  if not (private.has_permission('payments.record') or private.has_permission('registrations.manage')) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  return query
  select pay.id, e.id, e.user_id, p.full_name_ar, p.full_name_en, u.email::text, p.phone,
         c.title_ar, c.title_en, g.code,
         pay.amount_lyd, pay.method, pay.reference, pay.paid_on, pay.payer_note, pay.status,
         pay.review_note, pay.created_at, pay.reviewed_at,
         private.person_name(pay.recorded_by, 'ar'), private.person_name(pay.recorded_by, 'en'),
         case when pay.status = 'pending' then null else private.person_name(pay.reviewed_by, 'ar') end,
         case when pay.status = 'pending' then null else private.person_name(pay.reviewed_by, 'en') end,
         r.id, r.receipt_no, r.status, pay.corrects_payment_id,
         count(*) over ()
  from public.payments pay
  join public.enrollments e on e.id = pay.enrollment_id
  join public.profiles p on p.id = e.user_id
  join auth.users u on u.id = e.user_id
  join public.course_groups g on g.id = e.group_id
  join public.courses c on c.id = g.course_id
  left join public.payment_receipts r on r.payment_id = pay.id
  where (p_status is null or p_status = '' or pay.status = p_status)
    and (p_enrollment is null or e.id = p_enrollment)
    and (v_q is null
         or p.full_name_ar ilike '%' || v_q || '%' or p.full_name_en ilike '%' || v_q || '%'
         or u.email ilike '%' || v_q || '%'
         or (v_phone is not null and length(v_phone) >= 6 and private.phone_key(p.phone) like '%' || v_phone || '%')
         or p.phone ilike '%' || v_q || '%'
         or c.title_ar ilike '%' || v_q || '%' or c.title_en ilike '%' || v_q || '%'
         or g.code ilike '%' || v_q || '%'
         or r.receipt_no ilike '%' || v_q || '%'
         or pay.reference ilike '%' || v_q || '%')
  order by pay.created_at desc
  limit least(greatest(p_limit, 1), 200) offset greatest(p_offset, 0);
end;
$$;

-- -----------------------------------------------------------------------------
-- Dashboard: the earlier counts plus the totals of the full brief.
-- Amounts cover active (not cancelled) enrollments.
-- -----------------------------------------------------------------------------
create or replace function public.registrar_dashboard()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_money jsonb;
begin
  if not (private.has_permission('registrations.manage') or private.has_permission('payments.record')) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;

  select jsonb_build_object(
           'total_enrollments', count(*),
           'total_due', coalesce(sum(b.amount_due_lyd), 0),
           'total_collected', coalesce(sum(b.paid_lyd), 0),
           'total_remaining', coalesce(sum(b.balance_lyd), 0),
           'payments_full', count(*) filter (where b.payment_status = 'paid'),
           'payments_partial', count(*) filter (where b.payment_status = 'partial'),
           'payments_unpaid', count(*) filter (where b.payment_status = 'unpaid'),
           'fee_not_set', count(*) filter (where b.amount_due_lyd is null))
    into v_money
  from public.enrollment_balances b
  join public.enrollments e on e.id = b.enrollment_id
  where e.status <> 'cancelled';

  return v_money || jsonb_build_object(
    'total_trainees', (select count(*) from public.profiles p where private.is_trainee_account(p.id)),
    'new_trainees', (select count(*) from public.profiles p
                      where private.is_trainee_account(p.id) and p.created_at >= now() - interval '30 days'),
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
    'receipts_voided', (select count(*) from public.payment_receipts where status = 'voided'),
    'by_course', coalesce((
      select jsonb_agg(x order by x ->> 'sort', x ->> 'title_ar')
      from (
        select jsonb_build_object(
                 'course_id', c.id, 'title_ar', c.title_ar, 'title_en', c.title_en,
                 'sort', lpad(coalesce(c.sort_order, 999)::text, 4, '0'),
                 'enrollments', count(e.id),
                 'collected', coalesce(sum(b.paid_lyd), 0),
                 'remaining', coalesce(sum(b.balance_lyd), 0)) as x
        from public.courses c
        join public.course_groups g on g.course_id = c.id
        join public.enrollments e on e.group_id = g.id and e.status <> 'cancelled'
        join public.enrollment_balances b on b.enrollment_id = e.id
        group by c.id
      ) s), '[]'::jsonb),
    'by_group', coalesce((
      select jsonb_agg(x order by (x ->> 'enrollments')::int desc, x ->> 'code')
      from (
        select jsonb_build_object(
                 'group_id', g.id, 'code', g.code, 'title_ar', c.title_ar, 'title_en', c.title_en,
                 'capacity', g.capacity, 'state', private.group_state(g.status, g.capacity, count(e.id)),
                 'enrollments', count(e.id),
                 'collected', coalesce(sum(b.paid_lyd), 0),
                 'remaining', coalesce(sum(b.balance_lyd), 0)) as x
        from public.course_groups g
        join public.courses c on c.id = g.course_id
        join public.enrollments e on e.group_id = g.id and e.status <> 'cancelled'
        join public.enrollment_balances b on b.enrollment_id = e.id
        group by g.id, c.id
      ) s), '[]'::jsonb)
  );
end;
$$;

-- -----------------------------------------------------------------------------
-- Correction (admin, receipts.void): void the wrong receipt with a reason, keep it,
-- and record the corrected payment linked to the original. Returns the new receipt.
-- -----------------------------------------------------------------------------
create or replace function public.correct_payment(
  p_receipt uuid, p_amount numeric, p_method text, p_paid_on date,
  p_reference text default null, p_note text default null, p_reason text default null
) returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_rec     public.payment_receipts%rowtype;
  v_enr     public.enrollments%rowtype;
  v_paid    numeric;
  v_payment uuid;
begin
  if not private.has_permission('receipts.void') then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  select * into v_rec from public.payment_receipts where id = p_receipt;
  if not found or v_rec.status <> 'valid' then
    raise exception 'Only a valid receipt can be corrected' using errcode = 'P0001', hint = 'not_valid';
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

  -- Raises reason_required when the reason is missing; the original stays, voided.
  perform public.void_receipt(p_receipt, p_reason);

  select * into v_enr from public.enrollments where id = v_rec.enrollment_id for update;
  select coalesce(sum(amount_lyd), 0) into v_paid from public.payments
   where enrollment_id = v_enr.id and status = 'approved';
  if v_enr.amount_due_lyd is not null and v_paid + p_amount > v_enr.amount_due_lyd then
    raise exception 'The amount is more than the balance' using errcode = 'P0001', hint = 'over_balance';
  end if;

  insert into public.payments (enrollment_id, amount_lyd, method, provider, reference, paid_on,
                               payer_note, status, recorded_by, corrects_payment_id)
  values (v_enr.id, p_amount, p_method, 'manual',
          nullif(left(btrim(coalesce(p_reference, '')), 120), ''), p_paid_on,
          nullif(left(btrim(coalesce(p_note, '')), 1000), ''), 'approved', (select auth.uid()),
          v_rec.payment_id)
  returning id into v_payment;

  return (select r.id from public.payment_receipts r where r.payment_id = v_payment);
end;
$$;

-- -----------------------------------------------------------------------------
-- Grants
-- -----------------------------------------------------------------------------
revoke all on function public.registrar_find_accounts(text, text) from public;
revoke all on function public.registrar_groups(uuid, text) from public;
revoke all on function public.registrar_list_enrollments(text, uuid, uuid, text, text, integer, integer) from public;
revoke all on function public.registrar_list_payments(text, text, uuid, integer, integer) from public;
revoke all on function public.correct_payment(uuid, numeric, text, date, text, text, text) from public;
grant execute on function public.registrar_find_accounts(text, text) to authenticated;
grant execute on function public.registrar_groups(uuid, text) to authenticated;
grant execute on function public.registrar_list_enrollments(text, uuid, uuid, text, text, integer, integer) to authenticated;
grant execute on function public.registrar_list_payments(text, text, uuid, integer, integer) to authenticated;
grant execute on function public.correct_payment(uuid, numeric, text, date, text, text, text) to authenticated;
