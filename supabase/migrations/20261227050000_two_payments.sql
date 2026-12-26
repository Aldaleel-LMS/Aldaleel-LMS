-- A fee is collected at once or in two payments: the second one is the whole balance.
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

  if v_paid > 0 and p_amount <> v_enr.amount_due_lyd - v_paid then
    raise exception 'The second payment is the whole balance' using errcode = 'P0001', hint = 'second_payment';
  end if;

  insert into public.payments (enrollment_id, amount_lyd, method, provider, reference, paid_on, payer_note, status, recorded_by)
  values (p_enrollment, p_amount, p_method, 'manual',
          nullif(left(btrim(coalesce(p_reference, '')), 120), ''), p_paid_on,
          nullif(left(btrim(coalesce(p_note, '')), 1000), ''), 'approved', (select auth.uid()))
  returning id into v_payment;

  return (select r.id from public.payment_receipts r where r.payment_id = v_payment);
end;
$$;
