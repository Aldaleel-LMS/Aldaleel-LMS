-- The system manager sets a course's price and, where paying in two parts is allowed, the
-- share of the first part. The registration manager types neither.

-- Empty: the fee is paid in full. Otherwise the first payment's share, the second being the rest.
alter table public.courses
  add column first_payment_percent integer check (first_payment_percent between 1 and 99);

-- The price in force: the newest one valid today, preferring the general and the published one.
create or replace function private.course_price(p_course uuid)
returns numeric
language sql stable security definer set search_path = ''
as $$
  select p.amount_lyd from public.course_pricing p
   where p.course_id = p_course and p.amount_lyd > 0
     and coalesce(p.valid_from, '-infinity') <= (now() at time zone 'Africa/Tripoli')::date
     and coalesce(p.valid_to, 'infinity') >= (now() at time zone 'Africa/Tripoli')::date
   order by (p.delivery_option_id is null) desc, p.is_published desc, p.created_at desc
   limit 1;
$$;
revoke all on function private.course_price(uuid) from public, anon, authenticated;

create or replace function public.registration_course_prices()
returns table (course_id uuid, price numeric, first_percent integer)
language sql stable security definer set search_path = ''
as $$
  select c.id, private.course_price(c.id), c.first_payment_percent
  from public.courses c where private.has_permission('registrations.manage');
$$;

drop function public.registration_enroll(uuid[], uuid, uuid, numeric, date);
create or replace function public.registration_enroll(
  p_users uuid[], p_course uuid, p_trainer uuid, p_date date
) returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_code  text;
  v_group uuid;
  v_user  uuid;
  v_done  integer := 0;
  v_fee   numeric := private.course_price(p_course);
begin
  if not private.has_permission('registrations.manage') then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if p_date is null or coalesce(cardinality(p_users), 0) not between 1 and 200 then
    raise exception 'Invalid registration' using errcode = '22023';
  end if;
  if p_trainer is not null and not exists
     (select 1 from public.user_roles where user_id = p_trainer and role_code = 'trainer') then
    raise exception 'Not a trainer' using errcode = '22023';
  end if;
  if v_fee is null then
    raise exception 'The course has no price' using errcode = 'P0001', hint = 'no_price';
  end if;
  select left('GEN-' || c.slug, 40) into v_code from public.courses c where c.id = p_course;
  if v_code is null then
    raise exception 'No such course' using errcode = '22023';
  end if;
  select id into v_group from public.course_groups
   where course_id = p_course and (status = 'open' or code = v_code)
   order by (status = 'open') desc, created_at desc
   limit 1;
  if v_group is null then
    insert into public.course_groups (course_id, code, capacity, status)
    values (p_course, v_code, 1000, 'draft')
    returning id into v_group;
  end if;
  foreach v_user in array p_users loop
    continue when not private.is_trainee_account(v_user);
    continue when exists (select 1 from public.enrollments e join public.course_groups g on g.id = e.group_id
                          where e.user_id = v_user and g.course_id = p_course and e.status <> 'cancelled');
    -- A cancelled registration is opened again, waiting for payment like a new one.
    update public.enrollments
       set status = 'pending', amount_due_lyd = v_fee, trainer_id = p_trainer, subscribed_on = p_date
     where user_id = v_user and group_id = v_group;
    if not found then
      insert into public.enrollments (user_id, group_id, amount_due_lyd, trainer_id, subscribed_on, created_by)
      values (v_user, v_group, v_fee, p_trainer, p_date, (select auth.uid()));
    end if;
    v_done := v_done + 1;
  end loop;
  return v_done;
end;
$$;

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
  v_percent integer;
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

  -- A first payment that is not the whole fee is allowed only as the course's set share.
  if v_paid = 0 and p_amount <> v_enr.amount_due_lyd then
    select c.first_payment_percent into v_percent
      from public.course_groups g join public.courses c on c.id = g.course_id
     where g.id = v_enr.group_id;
    if v_percent is null then
      raise exception 'This course is paid in full' using errcode = 'P0001', hint = 'full_only';
    end if;
    if p_amount <> round(v_enr.amount_due_lyd * v_percent / 100.0, 2) then
      raise exception 'The first payment is the course share' using errcode = 'P0001', hint = 'first_part';
    end if;
  end if;

  insert into public.payments (enrollment_id, amount_lyd, method, provider, reference, paid_on, payer_note, status, recorded_by)
  values (p_enrollment, p_amount, p_method, 'manual',
          nullif(left(btrim(coalesce(p_reference, '')), 120), ''), p_paid_on,
          nullif(left(btrim(coalesce(p_note, '')), 1000), ''), 'approved', (select auth.uid()))
  returning id into v_payment;

  return (select r.id from public.payment_receipts r where r.payment_id = v_payment);
end;
$$;

drop function public.collection_list();
create or replace function public.collection_list()
returns table (
  enrollment_id uuid, subscribed_on date, status text,
  trainee_ar text, trainee_en text, phone text,
  course_ar text, course_en text, trainer text,
  fee numeric, paid numeric, receipt_id uuid, receipt_no text, first_part numeric
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not (private.has_permission('payments.record') or private.has_permission('registrations.manage')) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  return query
  select e.id, e.subscribed_on, e.status,
         private.person_name(e.user_id, 'ar'), private.person_name(e.user_id, 'en'), p.phone,
         c.title_ar, c.title_en, private.person_name(e.trainer_id, 'ar'),
         e.amount_due_lyd,
         coalesce((select sum(y.amount_lyd) from public.payments y
                   where y.enrollment_id = e.id and y.status = 'approved'), 0),
         r.id, r.receipt_no, round(e.amount_due_lyd * c.first_payment_percent / 100.0, 2)
  from public.enrollments e
  join public.profiles p on p.id = e.user_id
  join public.course_groups g on g.id = e.group_id
  join public.courses c on c.id = g.course_id
  left join lateral (
    select x.id, x.receipt_no from public.payment_receipts x
    where x.enrollment_id = e.id and x.status = 'valid'
    order by x.issued_at desc, x.receipt_no desc limit 1
  ) r on true
  where e.status <> 'cancelled' and e.amount_due_lyd is not null
  order by e.subscribed_on desc, e.created_at desc
  limit 500;
end;
$$;

revoke all on function public.registration_enroll(uuid[], uuid, uuid, date),
  public.registration_course_prices(), public.collection_list() from public, anon;
grant execute on function public.registration_enroll(uuid[], uuid, uuid, date),
  public.registration_course_prices(), public.collection_list() to authenticated;
