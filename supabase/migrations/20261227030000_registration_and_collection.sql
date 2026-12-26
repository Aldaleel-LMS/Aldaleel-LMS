-- Registration and collection are two jobs. The registration manager adds trainees to
-- courses and sets the fee; the collection manager confirms money and issues receipts.
-- Registering is never proof of payment: the enrollment waits until a payment is recorded.

alter table public.roles drop constraint roles_code_check;
alter table public.roles add constraint roles_code_check
  check (code in ('student', 'trainer', 'org_admin', 'admin', 'registrar', 'collector'));
insert into public.roles (code, name_ar, name_en) values ('collector', 'مدير التحصيل', 'Collection manager');
update public.roles set name_ar = 'مدير التسجيل', name_en = 'Registration manager' where code = 'registrar';
insert into public.role_permissions (role_code, permission_code) values
  ('collector', 'profile.update_own'),
  ('collector', 'payments.record');
delete from public.role_permissions where role_code = 'registrar' and permission_code = 'payments.record';

alter table public.enrollments
  add column subscribed_on date not null default ((now() at time zone 'Africa/Tripoli')::date),
  add column trainer_id uuid references public.profiles (id) on delete set null;
create index enrollments_trainer_idx on public.enrollments (trainer_id);
alter table public.payment_receipts add column trainer_name text;

-- The receipt keeps the trainer's name as it was on the day of issue.
create or replace function private.receipt_trainer()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  select private.person_name(e.trainer_id, 'ar') into new.trainer_name
    from public.enrollments e where e.id = new.enrollment_id and e.trainer_id is not null;
  return new;
end;
$$;
create trigger payment_receipts_trainer before insert on public.payment_receipts
  for each row execute function private.receipt_trainer();

-- Add several trainees to a course at once. Returns how many were added; staff accounts
-- and trainees already in the course are left as they are.
create or replace function public.registration_enroll(
  p_users uuid[], p_course uuid, p_trainer uuid, p_fee numeric, p_date date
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
begin
  if not private.has_permission('registrations.manage') then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if p_fee is null or p_fee <= 0 or p_date is null or coalesce(cardinality(p_users), 0) not between 1 and 200 then
    raise exception 'Invalid registration' using errcode = '22023';
  end if;
  if p_trainer is not null and not exists
     (select 1 from public.user_roles where user_id = p_trainer and role_code = 'trainer') then
    raise exception 'Not a trainer' using errcode = '22023';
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
       set status = 'pending', amount_due_lyd = p_fee, trainer_id = p_trainer, subscribed_on = p_date
     where user_id = v_user and group_id = v_group;
    if not found then
      insert into public.enrollments (user_id, group_id, amount_due_lyd, trainer_id, subscribed_on, created_by)
      values (v_user, v_group, p_fee, p_trainer, p_date, (select auth.uid()));
    end if;
    v_done := v_done + 1;
  end loop;
  return v_done;
end;
$$;

create or replace function public.registration_trainers()
returns table (id uuid, name_ar text, name_en text)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, private.person_name(p.id, 'ar'), private.person_name(p.id, 'en')
  from public.user_roles ur join public.profiles p on p.id = ur.user_id
  where ur.role_code = 'trainer' and p.is_active and private.has_permission('registrations.manage')
  order by 2;
$$;

-- Accounts people opened for themselves: those made by staff carry the temporary password mark.
create or replace function public.registration_self_registered()
returns table (id uuid)
language sql
stable
security definer
set search_path = ''
as $$
  select u.id from auth.users u
  where not coalesce(u.raw_user_meta_data, '{}'::jsonb) ? 'must_change_password'
    and private.has_permission('registrations.manage');
$$;

-- Every registration with what was paid on it, for both managers.
create or replace function public.collection_list()
returns table (
  enrollment_id uuid, subscribed_on date, status text,
  trainee_ar text, trainee_en text, phone text,
  course_ar text, course_en text, trainer text,
  fee numeric, paid numeric, receipt_id uuid, receipt_no text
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
         r.id, r.receipt_no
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

-- The registration manager cancels; only a payment opens a course.
drop function public.registrar_enroll_course(uuid, uuid);
create or replace function public.registrar_set_enrollment(p_enrollment uuid, p_status text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid;
begin
  if not private.has_permission('registrations.manage') then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if p_status <> 'cancelled' then
    raise exception 'Only a cancellation is made here' using errcode = '42501';
  end if;
  select user_id into v_user from public.enrollments where id = p_enrollment;
  if v_user is null or not private.is_trainee_account(v_user) then
    raise exception 'Only trainee accounts can be changed here' using errcode = 'P0001', hint = 'not_trainee';
  end if;
  update public.enrollments set status = p_status where id = p_enrollment;
end;
$$;

revoke all on function public.registration_enroll(uuid[], uuid, uuid, numeric, date),
  public.registration_trainers(), public.registration_self_registered(), public.collection_list() from public, anon;
grant execute on function public.registration_enroll(uuid[], uuid, uuid, numeric, date),
  public.registration_trainers(), public.registration_self_registered(), public.collection_list() to authenticated;
