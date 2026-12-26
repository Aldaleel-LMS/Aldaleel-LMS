-- Stage 1 of the numbering system: USR identifies the account, REG-course-trainer-sequence a
-- registration. Registrations numbered before this keep their number until management approves a
-- migration. A number is never edited or given twice.

-- The trainer's letter is kept in their record, never guessed from the name.
alter table public.profiles add column trainer_code text;
alter table public.profiles add constraint profiles_trainer_code_key unique (trainer_code);
alter table public.profiles add constraint profiles_trainer_code_check check (trainer_code ~ '^[A-Z]{1,3}$');
create or replace trigger profiles_audit_identity
  after update of full_name_ar, full_name_en, phone, trainer_code on public.profiles
  for each row execute function private.audit_row('id');

update public.profiles set trainer_code = 'D' where id = '585d54da-77ee-4001-85a1-efd82f358d01';
update public.profiles set trainer_code = 'A' where id = 'ee68fd49-a4c2-4af2-b76f-2208df895659';

-- The two programmes not yet on the platform, hidden until the manager publishes them.
insert into public.courses (program_id, slug, code, title_ar, title_en, status, sort_order)
select p.id, c.slug, c.code, c.title_ar, c.title_en, 'draft',
       c.place + coalesce((select max(sort_order) from public.courses), 0)
  from (select id from public.programs order by sort_order limit 1) p,
       (values ('pmi-cp-preparation', 'CP', 'التحضير لشهادة PMI-CP', 'PMI-CP Exam Preparation', 1),
               ('pmi-pmocp-preparation', 'PMOCP', 'التحضير لشهادة PMI-PMOCP', 'PMI-PMOCP Exam Preparation', 2))
         as c (slug, code, title_ar, title_en, place)
on conflict do nothing;

-- One counter per numbering series. The upsert locks the series' row, so two saves at once cannot
-- share a number, and a counter only goes up.
create table private.serial_counters (key text primary key, last_no integer not null);

create or replace function private.next_serial(p_key text, p_width integer)
returns text language plpgsql security definer set search_path = ''
as $$
declare
  v_no integer;
begin
  insert into private.serial_counters as s (key, last_no) values (p_key, 1)
    on conflict (key) do update set last_no = s.last_no + 1
    returning s.last_no into v_no;
  return p_key || '-' || case when v_no < 10 ^ p_width then lpad(v_no::text, p_width, '0') else v_no::text end;
end;
$$;
revoke all on function private.next_serial(text, integer) from public, anon, authenticated;

alter table public.enrollments add column reg_no text;
alter table public.enrollments add constraint enrollments_reg_no_key unique (reg_no);

-- The number is given when a registration has a trainer with a code. A later change of trainer
-- is kept in the audit log and does not renumber.
create or replace function private.give_trainee_code()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  v_course  text;
  v_trainer text;
begin
  if tg_op = 'UPDATE' then
    new.trainee_code := old.trainee_code;
    new.reg_no := old.reg_no;
  else
    new.trainee_code := null;
    new.reg_no := null;
  end if;
  if new.reg_no is null and new.trainee_code is null and new.trainer_id is not null then
    select p.trainer_code into v_trainer from public.profiles p where p.id = new.trainer_id;
    if v_trainer is not null then
      select c.code into v_course from public.course_groups g join public.courses c on c.id = g.course_id
       where g.id = new.group_id;
      new.reg_no := private.next_serial('REG-' || v_course || '-' || v_trainer, 4);
    end if;
  end if;
  return new;
end;
$$;
create or replace trigger enrollments_trainee_code before insert or update on public.enrollments
  for each row execute function private.give_trainee_code();

create or replace function private.check_trainer(p_trainer uuid)
returns void language plpgsql stable security definer set search_path = ''
as $$
begin
  if not exists (select 1 from public.user_roles where user_id = p_trainer and role_code = 'trainer') then
    raise exception 'Not a trainer' using errcode = '22023';
  end if;
  if not exists (select 1 from public.profiles where id = p_trainer and trainer_code is not null) then
    raise exception 'The trainer has no code' using errcode = 'P0001', hint = 'trainer_code_missing';
  end if;
end;
$$;
revoke all on function private.check_trainer(uuid) from public, anon, authenticated;

create or replace function public.admin_set_trainer_code(p_user uuid, p_code text)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if not private.has_permission('users.manage') then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if not exists (select 1 from public.user_roles where user_id = p_user and role_code = 'trainer') then
    raise exception 'Not a trainer' using errcode = '22023';
  end if;
  update public.profiles set trainer_code = nullif(upper(btrim(coalesce(p_code, ''))), '') where id = p_user;
end;
$$;

create or replace function public.set_enrollment_trainer(p_enrollment uuid, p_trainer uuid)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if not private.has_permission('registrations.manage') then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  perform private.check_trainer(p_trainer);
  update public.enrollments set trainer_id = p_trainer where id = p_enrollment;
end;
$$;
revoke all on function public.admin_set_trainer_code(uuid, text), public.set_enrollment_trainer(uuid, uuid)
  from public, anon;
grant execute on function public.admin_set_trainer_code(uuid, text), public.set_enrollment_trainer(uuid, uuid)
  to authenticated;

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
  if p_trainer is null then
    raise exception 'Choose the trainer' using errcode = 'P0001', hint = 'trainer_required';
  end if;
  perform private.check_trainer(p_trainer);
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

create or replace function public.collection_list()
returns table (
  enrollment_id uuid, subscribed_on date, status text,
  trainee_ar text, trainee_en text, phone text,
  course_ar text, course_en text, trainer text,
  fee numeric, paid numeric, receipt_id uuid, receipt_no text, first_part numeric, trainee_code text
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
         r.id, r.receipt_no, round(e.amount_due_lyd * c.first_payment_percent / 100.0, 2), coalesce(e.reg_no, e.trainee_code)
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
