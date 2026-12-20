-- An approved payment may never push the approved total above the fee, on any path.
-- The RPCs (registrar_confirm_payment, correct_payment, ...) already check this; a direct
-- insert or update of payments.status (the admin payments page) did not.
create or replace function private.check_payment_balance()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_due  numeric;
  v_paid numeric;
begin
  if new.status <> 'approved' then
    return new;
  end if;
  if tg_op = 'UPDATE' and old.status = 'approved' then
    return new;
  end if;
  -- Serialises two approvals for the same enrollment.
  select amount_due_lyd into v_due from public.enrollments where id = new.enrollment_id for update;
  if v_due is null then
    return new;
  end if;
  select coalesce(sum(amount_lyd), 0) into v_paid from public.payments
   where enrollment_id = new.enrollment_id and status = 'approved' and id <> new.id;
  if v_paid + new.amount_lyd > v_due then
    raise exception 'The amount is more than the balance' using errcode = 'P0001', hint = 'over_balance';
  end if;
  return new;
end;
$$;

revoke all on function private.check_payment_balance() from public, anon, authenticated;

drop trigger if exists payments_check_balance on public.payments;
create trigger payments_check_balance
  before insert or update of status on public.payments
  for each row execute function private.check_payment_balance();
