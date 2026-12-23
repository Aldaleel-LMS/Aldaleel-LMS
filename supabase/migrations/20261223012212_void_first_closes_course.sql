-- Voiding the receipt of the first installment (or the only payment) closes the course again (reference document rule).
-- Voiding a later installment only puts it back to unpaid. Same signature and permissions as before; nothing is dropped.
create or replace function public.void_receipt(p_receipt uuid, p_reason text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_rec   public.payment_receipts%rowtype;
  v_enr   public.enrollments%rowtype;
  v_paid  numeric;
  v_first numeric;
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

  -- Reference document rule: voiding the receipt of the first installment (or of the only payment) closes the
  -- course again; voiding a later installment only puts that installment back to unpaid (the status view allocates
  -- approved payments first installment first). A later approved payment opens the course again by itself.
  select * into v_enr from public.enrollments where id = v_rec.enrollment_id for update;
  if found and v_enr.status = 'confirmed' then
    select coalesce(sum(amount_lyd), 0) into v_paid
      from public.payments where enrollment_id = v_enr.id and status = 'approved';
    select amount_lyd into v_first from public.installments where enrollment_id = v_enr.id and seq = 1;
    if v_paid < coalesce(v_first, 0.01) then
      update public.enrollments set status = 'pending' where id = v_enr.id;
    end if;
  end if;
end;
$$;
