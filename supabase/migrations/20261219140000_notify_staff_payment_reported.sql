-- Tell the staff who handle payments when a trainee reports a bank transfer.
-- One in-app notification per active user whose role holds payments.review or payments.record
-- (admins and registrars); it links to the payments screen where the report waits for review.

create or replace function private.notify_payment_reported()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name_ar text;
  v_name_en text;
begin
  if new.status <> 'pending' or new.method <> 'bank_transfer' then
    return new;
  end if;

  select p.full_name_ar, p.full_name_en into v_name_ar, v_name_en
    from public.enrollments e join public.profiles p on p.id = e.user_id
   where e.id = new.enrollment_id;

  insert into public.notifications (user_id, kind, title_ar, title_en, body_ar, body_en, link)
  select distinct ur.user_id, 'payment_reported',
         'إبلاغ جديد عن حوالة مصرفية', 'New bank transfer reported',
         left('المتدرب: ' || coalesce(v_name_ar, v_name_en, '—') || ' · المبلغ: ' || new.amount_lyd::text || ' د.ل', 1000),
         left('Trainee: ' || coalesce(v_name_en, v_name_ar, '—') || ' · Amount: ' || new.amount_lyd::text || ' LYD', 1000),
         '/admin/registration/payments'
    from public.user_roles ur
    join public.profiles pr on pr.id = ur.user_id
    join public.role_permissions rp on rp.role_code = ur.role_code
   where rp.permission_code in ('payments.review', 'payments.record')
     and pr.is_active
     and ur.user_id is distinct from new.recorded_by;
  return new;
end;
$$;
revoke all on function private.notify_payment_reported() from public;

drop trigger if exists payments_notify_reported on public.payments;
create trigger payments_notify_reported
  after insert on public.payments
  for each row execute function private.notify_payment_reported();
