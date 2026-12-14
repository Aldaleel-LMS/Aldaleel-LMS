-- =============================================================================
-- Direct / cash payment and shareable receipts (the owner's brief of 2026-12-15)
--
--   * a partial payment opens the course at once (the owner's decision): any
--     approved payment confirms a pending enrollment, not only the last one
--   * registrar_direct_payment: enroll (when not yet enrolled) and record a full or
--     partial payment received in person, in one step
--   * payment methods: cash, bank transfer, bank cheque, bank card, mobile payment
--   * every receipt gets an unguessable verification code, and verify_receipt()
--     lets whoever holds the link read the receipt and whether it admits to the course
--
-- Additive: one column on payment_receipts, a wider payment method check, two new
-- functions and three replaced ones. No existing data is changed.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Any approved payment confirms a pending enrollment (before: only when the total
-- reached the fee). The balance stays visible as "partly paid".
-- -----------------------------------------------------------------------------
create or replace function private.apply_payment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_enr public.enrollments%rowtype;
begin
  if tg_op = 'UPDATE' and new.status is not distinct from old.status then
    return null;
  end if;
  select * into v_enr from public.enrollments where id = new.enrollment_id for update;
  if new.status = 'approved' then
    perform private.notify(v_enr.user_id, 'payment.approved',
      'تم تأكيد دفعتك', 'Your payment was confirmed', null, null, '/learn/enrollments/' || v_enr.id);
    if v_enr.status = 'pending' and v_enr.amount_due_lyd is not null then
      update public.enrollments set status = 'confirmed' where id = v_enr.id;
    end if;
  elsif new.status = 'rejected' then
    perform private.notify(v_enr.user_id, 'payment.rejected',
      'لم يتم قبول الدفعة', 'Your payment could not be confirmed',
      new.review_note, new.review_note, '/learn/enrollments/' || v_enr.id);
  end if;
  return null;
end;
$$;

-- -----------------------------------------------------------------------------
-- Payment methods: also bank cheque, bank card (point of sale) and mobile payment.
-- 'online' stays reserved for a future gateway. The two functions below are the
-- earlier ones with only the list of accepted methods widened.
-- -----------------------------------------------------------------------------
alter table public.payments drop constraint payments_method_check;
alter table public.payments add constraint payments_method_check
  check (method in ('bank_transfer', 'cash', 'online', 'cheque', 'card', 'mobile'));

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
  if p_method not in ('cash', 'bank_transfer', 'cheque', 'card', 'mobile') then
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
  if p_method not in ('cash', 'bank_transfer', 'cheque', 'card', 'mobile') then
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
-- Verification code: 32 hex characters (random, not guessable from the number).
-- The receipt protection trigger already makes it immutable.
-- -----------------------------------------------------------------------------
alter table public.payment_receipts
  add column verification_code text not null default replace(gen_random_uuid()::text, '-', '');
create unique index payment_receipts_verification_idx on public.payment_receipts (verification_code);

-- What the holder of a receipt link sees: the receipt, without the reference, notes,
-- account id or any contact detail. "admits" is true while the receipt is valid and
-- the enrollment is still active.
create or replace function public.verify_receipt(p_code text)
returns table (
  receipt_no text, issued_at timestamptz, paid_on date,
  trainee_name_ar text, trainee_name_en text, course_title_ar text, course_title_en text,
  group_code text, amount_due_lyd numeric, amount_paid_lyd numeric, total_paid_lyd numeric,
  balance_lyd numeric, method text, status text, admits boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select r.receipt_no, r.issued_at, r.paid_on,
         r.trainee_name_ar, r.trainee_name_en, r.course_title_ar, r.course_title_en,
         r.group_code, r.amount_due_lyd, r.amount_paid_lyd, r.total_paid_lyd,
         r.balance_lyd, r.method, r.status,
         r.status = 'valid' and e.status in ('confirmed', 'completed')
  from public.payment_receipts r
  join public.enrollments e on e.id = r.enrollment_id
  where r.verification_code = lower(btrim(coalesce(p_code, '')))
    and char_length(coalesce(p_code, '')) <= 64;
$$;

-- -----------------------------------------------------------------------------
-- Direct payment (cash unless another method is given). p_amount is what the officer saw on screen and collected:
-- for 'full' it must equal the remaining balance, for 'partial' it must be less.
-- Enrolling (when needed) and recording happen in one transaction, so a refused
-- payment leaves no enrollment behind. Returns the receipt.
-- -----------------------------------------------------------------------------
create or replace function public.registrar_direct_payment(
  p_user uuid, p_group uuid, p_kind text, p_amount numeric, p_paid_on date,
  p_reference text default null, p_note text default null, p_method text default 'cash'
) returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_enr     public.enrollments%rowtype;
  v_id      uuid;
  v_balance numeric;
begin
  if not private.has_permission('payments.record') then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if p_kind is null or p_kind not in ('full', 'partial') then
    raise exception 'Invalid payment kind' using errcode = '22023';
  end if;

  select id into v_id from public.enrollments
   where user_id = p_user and group_id = p_group and status <> 'cancelled';
  if v_id is null then
    -- Checks registrations.manage, the trainee account, the group and the seat.
    v_id := public.registrar_enroll(p_user, p_group);
  end if;

  select * into v_enr from public.enrollments where id = v_id for update;
  if v_enr.amount_due_lyd is null then
    raise exception 'The fee for this enrollment is not set' using errcode = 'P0001', hint = 'fee_not_set';
  end if;
  select v_enr.amount_due_lyd - coalesce(sum(amount_lyd), 0) into v_balance
    from public.payments where enrollment_id = v_id and status = 'approved';
  if v_balance <= 0 then
    raise exception 'Nothing is left to pay' using errcode = 'P0001', hint = 'already_paid';
  end if;
  if p_kind = 'full' and p_amount is distinct from v_balance then
    raise exception 'The full amount is the remaining balance' using errcode = 'P0001', hint = 'amount_changed';
  end if;
  if p_kind = 'partial' and p_amount >= v_balance then
    raise exception 'A partial payment is less than the balance' using errcode = 'P0001', hint = 'partial_not_less';
  end if;

  -- Checks the amount and date again and issues the receipt.
  return public.registrar_record_payment(v_id, p_amount, p_method, p_paid_on, p_reference, p_note);
end;
$$;

revoke all on function public.verify_receipt(text) from public;
revoke all on function public.registrar_direct_payment(uuid, uuid, text, numeric, date, text, text, text) from public;
grant execute on function public.verify_receipt(text) to anon, authenticated;
grant execute on function public.registrar_direct_payment(uuid, uuid, text, numeric, date, text, text, text) to authenticated;
