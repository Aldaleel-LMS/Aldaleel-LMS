-- Optional installment plans (reference document, phase 2; approved on 2026-12-23: additive and optional).
-- An enrollment may have a plan: N installments (amount + due date) that add up to the fee.
-- Enrollments without a plan behave exactly as before. Payments, receipts and the way a payment
-- confirms an enrollment are NOT changed: approved payments are allocated to installments in order
-- (first installment first) by a view, so voiding a receipt automatically puts its installment back to unpaid.
-- Nothing is dropped; the new table starts empty.

create table public.installments (
  id            uuid primary key default gen_random_uuid(),
  enrollment_id uuid not null references public.enrollments (id) on delete cascade,
  seq           integer not null check (seq >= 1),
  amount_lyd    numeric(12, 2) not null check (amount_lyd > 0),
  due_on        date not null,
  created_by    uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at    timestamptz not null default now(),
  unique (enrollment_id, seq)
);
create index installments_created_by_idx on public.installments (created_by);

alter table public.installments enable row level security;
revoke all on public.installments from anon, authenticated;
grant select on public.installments to authenticated;

-- A trainee reads their own plan; staff who record payments read all plans. Writes go through the RPC below only.
create policy "installments: read" on public.installments for select to authenticated
  using (
    exists (select 1 from public.enrollments e where e.id = installments.enrollment_id and e.user_id = (select auth.uid()))
    or (select private.has_permission('registrations.manage'))
    or (select private.has_permission('payments.record'))
  );

create trigger installments_audit after insert or update or delete on public.installments
  for each row execute function private.audit_row('id');

-- Set (or replace) the plan of an enrollment. Amounts must add up to the fee. Locked once a payment is approved.
create or replace function public.registrar_set_installment_plan(
  p_enrollment uuid, p_amounts numeric[], p_due_dates date[])
returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  v_enr  public.enrollments%rowtype;
  v_n    integer;
  v_sum  numeric := 0;
  i      integer;
begin
  if not (private.has_permission('registrations.manage') or private.has_permission('payments.record')) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  v_n := coalesce(array_length(p_amounts, 1), 0);
  if v_n < 1 or v_n > 24 or v_n is distinct from coalesce(array_length(p_due_dates, 1), 0) then
    raise exception 'The plan needs between 1 and 24 installments, each with an amount and a due date'
      using errcode = 'P0001', hint = 'plan_invalid';
  end if;
  for i in 1 .. v_n loop
    if p_amounts[i] is null or p_amounts[i] <= 0 or p_due_dates[i] is null
       or (i > 1 and p_due_dates[i] < p_due_dates[i - 1]) then
      raise exception 'Every installment needs a positive amount and the due dates must not go backwards'
        using errcode = 'P0001', hint = 'plan_invalid';
    end if;
    v_sum := v_sum + round(p_amounts[i], 2);
  end loop;

  select * into v_enr from public.enrollments where id = p_enrollment for update;
  if not found then
    raise exception 'Enrollment not found' using errcode = 'P0002';
  end if;
  if v_enr.status = 'cancelled' then
    raise exception 'A cancelled registration cannot have a plan' using errcode = 'P0001', hint = 'plan_invalid';
  end if;
  if v_enr.amount_due_lyd is null then
    raise exception 'Set the fee first' using errcode = 'P0001', hint = 'fee_not_set';
  end if;
  if v_sum <> v_enr.amount_due_lyd then
    raise exception 'The installments must add up to the fee' using errcode = 'P0001', hint = 'plan_sum_mismatch';
  end if;
  if exists (select 1 from public.payments where enrollment_id = p_enrollment and status = 'approved') then
    raise exception 'The plan cannot change after a payment was approved' using errcode = 'P0001', hint = 'plan_locked';
  end if;

  delete from public.installments where enrollment_id = p_enrollment;
  for i in 1 .. v_n loop
    insert into public.installments (enrollment_id, seq, amount_lyd, due_on)
    values (p_enrollment, i, round(p_amounts[i], 2), p_due_dates[i]);
  end loop;
  return v_n;
end;
$$;
revoke all on function public.registrar_set_installment_plan(uuid, numeric[], date[]) from public, anon;
grant execute on function public.registrar_set_installment_plan(uuid, numeric[], date[]) to authenticated;

-- Each installment with what has been paid toward it (approved payments, first installment first) and its status.
create or replace view public.installment_status with (security_invoker = true) as
with paid as (
  select enrollment_id, sum(amount_lyd) as total
  from public.payments where status = 'approved' group by enrollment_id
), allocated as (
  select i.*,
         coalesce(sum(i.amount_lyd) over (partition by i.enrollment_id order by i.seq
                  rows between unbounded preceding and 1 preceding), 0) as before_amount
  from public.installments i
)
select a.id, a.enrollment_id, e.user_id, e.group_id, e.status as enrollment_status,
       a.seq, a.amount_lyd, a.due_on,
       least(a.amount_lyd, greatest(coalesce(p.total, 0) - a.before_amount, 0))::numeric(12, 2) as paid_lyd,
       (a.amount_lyd - least(a.amount_lyd, greatest(coalesce(p.total, 0) - a.before_amount, 0)))::numeric(12, 2) as remaining_lyd,
       case
         when coalesce(p.total, 0) - a.before_amount >= a.amount_lyd then 'paid'
         when a.due_on < (now() at time zone 'Africa/Tripoli')::date then 'overdue'
         else 'upcoming'
       end as status,
       greatest((now() at time zone 'Africa/Tripoli')::date - a.due_on, 0) as days_late
from allocated a
join public.enrollments e on e.id = a.enrollment_id
left join paid p on p.enrollment_id = a.enrollment_id;

-- Arrears: unpaid installments past their due date on registrations that are not cancelled.
-- An overdue installment is reported only; it never closes the course by itself.
create or replace view public.overdue_installments with (security_invoker = true) as
select * from public.installment_status
where status = 'overdue' and enrollment_status <> 'cancelled';

-- New views inherit broad default grants: keep only what is needed (signed-in read; RLS still applies).
revoke all on public.installment_status, public.overdue_installments from anon, authenticated;
grant select on public.installment_status, public.overdue_installments to authenticated;
