-- =============================================================================
-- Registrar dashboard: "amount due" is what trainees still owe (the owner's rule,
-- 2026-12-12: الرسوم المستحقة = القيمة × عدد المنتسبين الذين لم يدفعوا).
--   * unpaid enrollment     -> its full fee is due
--   * partly paid           -> only its remaining balance is due
--   * paid in full          -> nothing is due
-- So total_due is the sum of balances. The sum of all fees moves to total_fees;
-- total_remaining stays (same value) for older pages. Only this function changes.
-- =============================================================================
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
           'total_fees', coalesce(sum(b.amount_due_lyd), 0),
           'total_due', coalesce(sum(b.balance_lyd), 0),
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
                 'unpaid', count(e.id) filter (where b.payment_status <> 'paid'),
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
                 'unpaid', count(e.id) filter (where b.payment_status <> 'paid'),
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
