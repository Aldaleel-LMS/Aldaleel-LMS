-- Two numbers, each with one job. The user number identifies an account. The trainee number
-- identifies a registration in one course (PMP-0001), in that course's own sequence.
alter table public.profiles rename column participant_no to user_no;
alter table public.profiles rename constraint profiles_participant_no_key to profiles_user_no_key;

alter table public.courses add column code text;
update public.courses set code = case slug
  when 'pmi-rmp-preparation' then 'RMP'
  when 'pmi-acp-preparation' then 'ACP'
  when 'capm-preparation' then 'CAPM'
  when 'pmp-preparation' then 'PMP'
  when 'microsoft-project' then 'MSP'
end;

-- A course saved without a code gets one from the capitals in its title.
create or replace function private.fill_course_code()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  v_base text;
  v_code text;
  i      integer := 0;
begin
  if coalesce(btrim(new.code), '') <> '' then
    new.code := upper(btrim(new.code));
    return new;
  end if;
  -- "PMI-RMP" is known as RMP: the institute's name is left out.
  v_base := coalesce((regexp_match(replace(new.title_en, 'PMI-', ''), '\m([A-Z]{2,5})\M'))[1],
    left(upper(regexp_replace(initcap(new.title_en), '[^A-Z]', '', 'g')), 5));
  if length(v_base) < 2 then v_base := 'CRS'; end if;
  v_code := v_base;
  while exists (select 1 from public.courses where code = v_code and id is distinct from new.id) loop
    v_code := left(v_base, 4) || chr(65 + i / 26) || chr(65 + i % 26);
    i := i + 1;
  end loop;
  new.code := v_code;
  return new;
end;
$$;
create trigger courses_fill_code before insert or update on public.courses
  for each row execute function private.fill_course_code();
update public.courses set code = code where code is null;

alter table public.courses alter column code set not null;
alter table public.courses add constraint courses_code_key unique (code);
alter table public.courses add constraint courses_code_check check (code ~ '^[A-Z]{2,6}$');

-- The last number given under each course code. It only goes up, so a number is never given twice.
create table private.trainee_counters (code text primary key, last_no integer not null);

alter table public.enrollments add column trainee_code text;
alter table public.enrollments add constraint enrollments_trainee_code_key unique (trainee_code);

with numbered as (
  select e.id, c.code, row_number() over (partition by c.id order by e.created_at, e.id) as no
  from public.enrollments e
  join public.course_groups g on g.id = e.group_id
  join public.courses c on c.id = g.course_id
)
update public.enrollments e set trainee_code = n.code || '-' || lpad(n.no::text, 4, '0')
  from numbered n where n.id = e.id;

insert into private.trainee_counters (code, last_no)
select split_part(trainee_code, '-', 1), max(split_part(trainee_code, '-', 2)::integer)
  from public.enrollments where trainee_code is not null group by 1;

-- The upsert locks the course's counter row, so two registrations at once cannot share a number.
create or replace function private.give_trainee_code()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  v_code text;
  v_no   integer;
begin
  if tg_op = 'UPDATE' then
    new.trainee_code := old.trainee_code;
    return new;
  end if;
  select c.code into v_code from public.course_groups g join public.courses c on c.id = g.course_id
   where g.id = new.group_id;
  insert into private.trainee_counters as t (code, last_no) values (v_code, 1)
    on conflict (code) do update set last_no = t.last_no + 1
    returning t.last_no into v_no;
  new.trainee_code := v_code || '-' || case when v_no < 10000 then lpad(v_no::text, 4, '0') else v_no::text end;
  return new;
end;
$$;
create trigger enrollments_trainee_code before insert or update of trainee_code on public.enrollments
  for each row execute function private.give_trainee_code();

drop function public.collection_list();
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
         r.id, r.receipt_no, round(e.amount_due_lyd * c.first_payment_percent / 100.0, 2), e.trainee_code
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
revoke all on function public.collection_list() from public, anon;
grant execute on function public.collection_list() to authenticated;
