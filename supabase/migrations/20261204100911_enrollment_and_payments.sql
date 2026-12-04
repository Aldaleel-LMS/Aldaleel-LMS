-- =============================================================================
-- 0005 · Groups, sessions, enrollments, payments and notifications (phase 3)
-- A group is one scheduled run of a course. Trainees enroll in an open group
-- (capacity is enforced under a row lock, so two people cannot take the last
-- seat), then pay by bank transfer or cash. Only staff confirm payments; a
-- trainee can never change a payment's or an enrollment's status.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Groups and sessions
-- -----------------------------------------------------------------------------
create table public.course_groups (
  id                  uuid primary key default gen_random_uuid(),
  course_id           uuid not null references public.courses (id) on delete restrict,
  delivery_option_id  uuid references public.course_delivery_options (id) on delete set null,
  code                text not null unique check (code ~ '^[A-Za-z0-9-]{2,40}$'),
  starts_on           date,
  ends_on             date,
  capacity            integer not null check (capacity between 1 and 1000),
  status              text not null default 'draft'
                        check (status in ('draft', 'open', 'closed', 'completed', 'cancelled')),
  location_ar         text check (char_length(location_ar) <= 300),
  location_en         text check (char_length(location_en) <= 300),
  notes_ar            text check (char_length(notes_ar) <= 2000),
  notes_en            text check (char_length(notes_en) <= 2000),
  created_by          uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  check (ends_on is null or starts_on is null or ends_on >= starts_on)
);
create index course_groups_course_status_idx on public.course_groups (course_id, status);
create index course_groups_delivery_idx on public.course_groups (delivery_option_id);
create index course_groups_created_by_idx on public.course_groups (created_by);

create table public.group_trainers (
  group_id    uuid not null references public.course_groups (id) on delete cascade,
  trainer_id  uuid not null references public.profiles (id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (group_id, trainer_id)
);
create index group_trainers_trainer_idx on public.group_trainers (trainer_id);

create table public.group_sessions (
  id           uuid primary key default gen_random_uuid(),
  group_id     uuid not null references public.course_groups (id) on delete cascade,
  starts_at    timestamptz not null,
  ends_at      timestamptz not null,
  title_ar     text check (char_length(title_ar) <= 200),
  title_en     text check (char_length(title_en) <= 200),
  location_ar  text check (char_length(location_ar) <= 300),
  location_en  text check (char_length(location_en) <= 300),
  meeting_url  text check (meeting_url ~ '^https://' and char_length(meeting_url) <= 1000),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  check (ends_at > starts_at)
);
create index group_sessions_group_idx on public.group_sessions (group_id, starts_at);

-- -----------------------------------------------------------------------------
-- Enrollments
-- -----------------------------------------------------------------------------
create table public.enrollments (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references public.profiles (id) on delete restrict,
  group_id        uuid not null references public.course_groups (id) on delete restrict,
  status          text not null default 'pending'
                    check (status in ('pending', 'confirmed', 'cancelled', 'completed')),
  -- Copied from the published price when the trainee enrolls; null when no price
  -- is published yet (staff set it before confirming).
  amount_due_lyd  numeric(12, 2) check (amount_due_lyd >= 0),
  staff_note      text check (char_length(staff_note) <= 2000),
  confirmed_at    timestamptz,
  cancelled_at    timestamptz,
  created_by      uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
-- One active enrollment per person per group.
create unique index enrollments_one_active_idx on public.enrollments (user_id, group_id)
  where status <> 'cancelled';
create index enrollments_group_status_idx on public.enrollments (group_id, status);
create index enrollments_user_idx on public.enrollments (user_id, created_at desc);
create index enrollments_created_by_idx on public.enrollments (created_by);

-- -----------------------------------------------------------------------------
-- Payments
-- -----------------------------------------------------------------------------
create table public.payments (
  id             uuid primary key default gen_random_uuid(),
  enrollment_id  uuid not null references public.enrollments (id) on delete restrict,
  amount_lyd     numeric(12, 2) not null check (amount_lyd > 0),
  method         text not null check (method in ('bank_transfer', 'cash', 'online')),
  provider       text not null default 'manual' check (char_length(provider) <= 40),
  reference      text check (char_length(reference) <= 120),
  paid_on        date,
  payer_note     text check (char_length(payer_note) <= 1000),
  status         text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  review_note    text check (char_length(review_note) <= 1000),
  recorded_by    uuid references public.profiles (id) on delete set null default auth.uid(),
  reviewed_by    uuid references public.profiles (id) on delete set null,
  reviewed_at    timestamptz,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index payments_enrollment_idx on public.payments (enrollment_id);
create index payments_status_idx on public.payments (status, created_at desc);
create index payments_recorded_by_idx on public.payments (recorded_by);
create index payments_reviewed_by_idx on public.payments (reviewed_by);

-- -----------------------------------------------------------------------------
-- In-app notifications (written by triggers; the owner reads and marks read)
-- -----------------------------------------------------------------------------
create table public.notifications (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles (id) on delete cascade,
  kind        text not null check (char_length(kind) <= 60),
  title_ar    text not null check (char_length(title_ar) <= 200),
  title_en    text not null check (char_length(title_en) <= 200),
  body_ar     text check (char_length(body_ar) <= 1000),
  body_en     text check (char_length(body_en) <= 1000),
  link        text check (link ~ '^/' and char_length(link) <= 300),
  read_at     timestamptz,
  created_at  timestamptz not null default now()
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);

-- =============================================================================
-- Functions and triggers
-- =============================================================================

-- Seat check under a lock on the group row: concurrent inserts for the same group
-- queue here, so the count each one sees already includes the others.
create or replace function private.enforce_group_capacity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_capacity integer;
  v_taken    integer;
begin
  if tg_op = 'UPDATE' and not (old.status = 'cancelled' and new.status <> 'cancelled') then
    return new;
  end if;
  if new.status = 'cancelled' then
    return new;
  end if;
  select g.capacity into v_capacity from public.course_groups g where g.id = new.group_id for update;
  select count(*) into v_taken from public.enrollments e
   where e.group_id = new.group_id and e.status <> 'cancelled' and e.id <> new.id;
  if v_taken >= v_capacity then
    raise exception 'This group is full' using errcode = 'P0001', hint = 'group_full';
  end if;
  return new;
end;
$$;

create or replace function private.stamp_enrollment_status()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status is distinct from old.status then
    if new.status = 'confirmed' then new.confirmed_at := coalesce(new.confirmed_at, now()); end if;
    if new.status = 'cancelled' then new.cancelled_at := now(); end if;
  end if;
  return new;
end;
$$;

create or replace function private.notify(
  p_user uuid, p_kind text, p_title_ar text, p_title_en text, p_body_ar text, p_body_en text, p_link text
) returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.notifications (user_id, kind, title_ar, title_en, body_ar, body_en, link)
  values (p_user, p_kind, p_title_ar, p_title_en, p_body_ar, p_body_en, p_link);
$$;
revoke all on function private.notify(uuid, text, text, text, text, text, text) from public;

create or replace function private.notify_enrollment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ar text; v_en text;
begin
  select c.title_ar, c.title_en into v_ar, v_en
    from public.course_groups g join public.courses c on c.id = g.course_id where g.id = new.group_id;
  if tg_op = 'INSERT' then
    perform private.notify(new.user_id, 'enrollment.created',
      'تم استلام طلب تسجيلك', 'Your enrollment request was received',
      v_ar, v_en, '/learn/enrollments/' || new.id);
  elsif new.status is distinct from old.status then
    if new.status = 'confirmed' then
      perform private.notify(new.user_id, 'enrollment.confirmed',
        'تم تأكيد تسجيلك', 'Your enrollment is confirmed', v_ar, v_en, '/learn/enrollments/' || new.id);
    elsif new.status = 'cancelled' then
      perform private.notify(new.user_id, 'enrollment.cancelled',
        'تم إلغاء تسجيلك', 'Your enrollment was cancelled', v_ar, v_en, '/learn/enrollments/' || new.id);
    end if;
  end if;
  return null;
end;
$$;

create or replace function private.stamp_payment()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if new.status <> 'pending' then
      new.reviewed_by := (select auth.uid());
      new.reviewed_at := now();
    end if;
  elsif new.status is distinct from old.status then
    new.reviewed_by := (select auth.uid());
    new.reviewed_at := now();
  end if;
  return new;
end;
$$;

-- An approved payment that brings the total up to the amount due confirms a
-- pending enrollment. A rejected payment tells the trainee.
create or replace function private.apply_payment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_enr public.enrollments%rowtype;
  v_paid numeric;
begin
  if tg_op = 'UPDATE' and new.status is not distinct from old.status then
    return null;
  end if;
  select * into v_enr from public.enrollments where id = new.enrollment_id for update;
  if new.status = 'approved' then
    select coalesce(sum(amount_lyd), 0) into v_paid from public.payments
     where enrollment_id = new.enrollment_id and status = 'approved';
    perform private.notify(v_enr.user_id, 'payment.approved',
      'تم تأكيد دفعتك', 'Your payment was confirmed', null, null, '/learn/enrollments/' || v_enr.id);
    if v_enr.status = 'pending' and v_enr.amount_due_lyd is not null and v_paid >= v_enr.amount_due_lyd then
      update public.enrollments set status = 'confirmed' where id = v_enr.id;
    end if;
  elsif new.status = 'rejected' then
    perform private.notify(v_enr.user_id, 'payment.rejected',
      'لم يتم قبول الدفعة', 'Your payment could not be confirmed',
      new.review_note, new.review_note, '/learn/enrollments/' || v_enr.id);
  end if;
  return null;
end;
$$;

create trigger course_groups_set_updated_at before update on public.course_groups
  for each row execute function private.set_updated_at();
create trigger group_sessions_set_updated_at before update on public.group_sessions
  for each row execute function private.set_updated_at();
create trigger enrollments_set_updated_at before update on public.enrollments
  for each row execute function private.set_updated_at();
create trigger payments_set_updated_at before update on public.payments
  for each row execute function private.set_updated_at();

create trigger enrollments_capacity before insert or update of status on public.enrollments
  for each row execute function private.enforce_group_capacity();
create trigger enrollments_stamp_status before update on public.enrollments
  for each row execute function private.stamp_enrollment_status();
create trigger enrollments_notify after insert or update of status on public.enrollments
  for each row execute function private.notify_enrollment();
create trigger payments_stamp before insert or update on public.payments
  for each row execute function private.stamp_payment();
create trigger payments_apply after insert or update of status on public.payments
  for each row execute function private.apply_payment();

create trigger course_groups_audit after insert or update or delete on public.course_groups
  for each row execute function private.audit_row('id');
create trigger enrollments_audit after insert or update or delete on public.enrollments
  for each row execute function private.audit_row('id');
create trigger payments_audit after insert or update or delete on public.payments
  for each row execute function private.audit_row('id');
create trigger group_trainers_audit after insert or delete on public.group_trainers
  for each row execute function private.audit_row('group_id', 'trainer_id');

-- -----------------------------------------------------------------------------
-- Visibility helpers
-- -----------------------------------------------------------------------------
create or replace function private.is_group_public(p_group_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.course_groups g
    where g.id = p_group_id and g.status in ('open', 'closed', 'completed')
      and private.is_course_public(g.course_id)
  );
$$;

create or replace function private.is_enrolled_in_group(p_group_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.enrollments e
    where e.group_id = p_group_id and e.user_id = (select auth.uid()) and e.status in ('confirmed', 'completed')
  );
$$;

create or replace function private.teaches_group(p_group_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.group_trainers t
    where t.group_id = p_group_id and t.trainer_id = (select auth.uid())
  ) and private.has_permission('groups.teach');
$$;

create or replace function private.owns_enrollment(p_enrollment_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.enrollments e where e.id = p_enrollment_id and e.user_id = (select auth.uid()));
$$;

revoke all on function private.is_group_public(uuid), private.is_enrolled_in_group(uuid),
                       private.teaches_group(uuid), private.owns_enrollment(uuid) from public;
-- Visitor policies call these too; they return false when nobody is signed in.
grant execute on function private.is_group_public(uuid), private.is_enrolled_in_group(uuid),
                          private.teaches_group(uuid), private.owns_enrollment(uuid)
  to anon, authenticated, service_role;

-- -----------------------------------------------------------------------------
-- RPCs
-- -----------------------------------------------------------------------------

-- Seats left in public groups (visitors cannot read other people's enrollments).
create or replace function public.group_seats_left(p_group_ids uuid[])
returns table (group_id uuid, seats_left integer)
language sql
stable
security definer
set search_path = ''
as $$
  select g.id, greatest(g.capacity - count(e.id)::int, 0)
  from public.course_groups g
  left join public.enrollments e on e.group_id = g.id and e.status <> 'cancelled'
  where g.id = any (p_group_ids) and private.is_group_public(g.id)
  group by g.id, g.capacity;
$$;
revoke all on function public.group_seats_left(uuid[]) from public;
grant execute on function public.group_seats_left(uuid[]) to anon, authenticated;

-- The trainee's own enrollment. Validates the group, copies the published price
-- and lets the capacity trigger decide on the seat.
create or replace function public.enroll_in_group(p_group_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid    uuid := (select auth.uid());
  v_group  public.course_groups%rowtype;
  v_amount numeric;
  v_id     uuid;
begin
  if v_uid is null or not private.has_permission('enrollments.self') then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  select * into v_group from public.course_groups where id = p_group_id;
  if not found or v_group.status <> 'open' or not private.is_course_public(v_group.course_id) then
    raise exception 'This group is not open for enrollment' using errcode = 'P0001', hint = 'group_closed';
  end if;
  if exists (select 1 from public.enrollments
             where user_id = v_uid and group_id = p_group_id and status <> 'cancelled') then
    raise exception 'Already enrolled' using errcode = 'P0001', hint = 'already_enrolled';
  end if;

  -- Published, currently valid price: the group's delivery mode first, then a
  -- price that applies to every mode; the lowest if several apply.
  select p.amount_lyd into v_amount
  from public.course_pricing p
  where p.course_id = v_group.course_id and p.is_published
    and (p.valid_from is null or p.valid_from <= current_date)
    and (p.valid_to is null or p.valid_to >= current_date)
    and (p.delivery_option_id = v_group.delivery_option_id or p.delivery_option_id is null)
  order by (p.delivery_option_id is null), p.amount_lyd
  limit 1;

  insert into public.enrollments (user_id, group_id, amount_due_lyd, created_by)
  values (v_uid, p_group_id, v_amount, v_uid)
  returning id into v_id;
  return v_id;
end;
$$;
revoke all on function public.enroll_in_group(uuid) from public;
grant execute on function public.enroll_in_group(uuid) to authenticated;

-- Online meeting links: only for enrolled trainees, the group's trainers and staff.
create or replace function public.group_session_links(p_group_id uuid)
returns table (session_id uuid, meeting_url text)
language sql
stable
security definer
set search_path = ''
as $$
  select s.id, s.meeting_url from public.group_sessions s
  where s.group_id = p_group_id and s.meeting_url is not null
    and (private.is_enrolled_in_group(p_group_id) or private.teaches_group(p_group_id)
         or private.has_permission('groups.manage'));
$$;
revoke all on function public.group_session_links(uuid) from public;
grant execute on function public.group_session_links(uuid) to authenticated;

-- Staff list of people with their sign-in email (auth.users is not exposed).
create or replace function public.admin_list_users(p_search text default null, p_limit integer default 50, p_offset integer default 0)
returns table (
  id uuid, email text, full_name_ar text, full_name_en text, phone text,
  is_active boolean, roles text[], created_at timestamptz, total bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not (private.has_permission('users.manage') or private.has_permission('groups.manage')
          or private.has_permission('payments.review')) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  return query
  with matched as (
    select p.id, u.email::text as email, p.full_name_ar, p.full_name_en, p.phone, p.is_active, p.created_at
    from public.profiles p join auth.users u on u.id = p.id
    where p_search is null or p_search = ''
       or u.email ilike '%' || p_search || '%'
       or p.full_name_ar ilike '%' || p_search || '%'
       or p.full_name_en ilike '%' || p_search || '%'
       or p.phone ilike '%' || p_search || '%'
  )
  select m.id, m.email, m.full_name_ar, m.full_name_en, m.phone, m.is_active,
         coalesce((select array_agg(ur.role_code order by ur.role_code) from public.user_roles ur where ur.user_id = m.id), '{}'),
         m.created_at, count(*) over ()
  from matched m
  order by m.created_at desc
  limit least(greatest(p_limit, 1), 200) offset greatest(p_offset, 0);
end;
$$;
revoke all on function public.admin_list_users(text, integer, integer) from public;
grant execute on function public.admin_list_users(text, integer, integer) to authenticated;

-- Sign-in email of one person, for staff who notify them (payments, enrollments).
create or replace function public.admin_user_email(p_user uuid)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not (private.has_permission('users.manage') or private.has_permission('groups.manage')
          or private.has_permission('payments.review')) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  return (select u.email::text from auth.users u where u.id = p_user);
end;
$$;
revoke all on function public.admin_user_email(uuid) from public;
grant execute on function public.admin_user_email(uuid) to authenticated;

-- =============================================================================
-- Row Level Security
-- =============================================================================
alter table public.course_groups   enable row level security;
alter table public.group_trainers  enable row level security;
alter table public.group_sessions  enable row level security;
alter table public.enrollments     enable row level security;
alter table public.payments        enable row level security;
alter table public.notifications   enable row level security;

-- Groups: visitors see groups of public courses once they are open; trainers see
-- the groups they teach; managers see all.
create policy "course_groups: read" on public.course_groups
  for select to anon, authenticated
  using (private.is_group_public(id) or private.teaches_group(id)
         or (select private.has_permission('groups.manage')));
create policy "course_groups: managers insert" on public.course_groups
  for insert to authenticated with check ((select private.has_permission('groups.manage')));
create policy "course_groups: managers update" on public.course_groups
  for update to authenticated
  using ((select private.has_permission('groups.manage')))
  with check ((select private.has_permission('groups.manage')));
create policy "course_groups: managers delete" on public.course_groups
  for delete to authenticated using ((select private.has_permission('groups.manage')));

create policy "group_trainers: read" on public.group_trainers
  for select to authenticated
  using (trainer_id = (select auth.uid()) or private.is_enrolled_in_group(group_id)
         or (select private.has_permission('groups.manage')));
create policy "group_trainers: managers insert" on public.group_trainers
  for insert to authenticated with check ((select private.has_permission('groups.manage')));
create policy "group_trainers: managers delete" on public.group_trainers
  for delete to authenticated using ((select private.has_permission('groups.manage')));

-- Sessions: dates are public with the group; meeting links are not selectable
-- (column privileges below) and come only from group_session_links().
create policy "group_sessions: read" on public.group_sessions
  for select to anon, authenticated
  using (private.is_group_public(group_id) or private.teaches_group(group_id)
         or private.is_enrolled_in_group(group_id)
         or (select private.has_permission('groups.manage')));
create policy "group_sessions: managers insert" on public.group_sessions
  for insert to authenticated with check ((select private.has_permission('groups.manage')));
create policy "group_sessions: managers update" on public.group_sessions
  for update to authenticated
  using ((select private.has_permission('groups.manage')))
  with check ((select private.has_permission('groups.manage')));
create policy "group_sessions: managers delete" on public.group_sessions
  for delete to authenticated using ((select private.has_permission('groups.manage')));

-- Enrollments: trainees read their own (they enroll only through the RPC);
-- trainers read their groups'; staff read and manage all.
create policy "enrollments: read" on public.enrollments
  for select to authenticated
  using (user_id = (select auth.uid()) or private.teaches_group(group_id)
         or (select private.has_permission('groups.manage'))
         or (select private.has_permission('payments.review')));
create policy "enrollments: managers insert" on public.enrollments
  for insert to authenticated with check ((select private.has_permission('groups.manage')));
create policy "enrollments: managers update" on public.enrollments
  for update to authenticated
  using ((select private.has_permission('groups.manage')))
  with check ((select private.has_permission('groups.manage')));

-- Payments: a trainee may report a bank transfer for their own pending
-- enrollment; it starts pending and only reviewers change it.
create policy "payments: read" on public.payments
  for select to authenticated
  using (private.owns_enrollment(enrollment_id)
         or (select private.has_permission('payments.review')));
create policy "payments: trainee reports transfer" on public.payments
  for insert to authenticated
  with check (
    private.owns_enrollment(enrollment_id)
    and status = 'pending' and method = 'bank_transfer' and provider = 'manual'
    and recorded_by = (select auth.uid())
    and exists (select 1 from public.enrollments e where e.id = enrollment_id and e.status = 'pending')
  );
create policy "payments: reviewers insert" on public.payments
  for insert to authenticated with check ((select private.has_permission('payments.review')));
create policy "payments: reviewers update" on public.payments
  for update to authenticated
  using ((select private.has_permission('payments.review')))
  with check ((select private.has_permission('payments.review')));

-- Notifications: the owner reads them and marks them read.
create policy "notifications: owner reads" on public.notifications
  for select to authenticated using (user_id = (select auth.uid()));
create policy "notifications: owner marks read" on public.notifications
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- =============================================================================
-- Privileges
-- =============================================================================
revoke all on public.course_groups, public.group_trainers, public.group_sessions,
              public.enrollments, public.payments, public.notifications
  from anon, authenticated;

grant select on public.course_groups to anon, authenticated;
grant insert, update, delete on public.course_groups to authenticated;
grant select, insert, delete on public.group_trainers to authenticated;
grant select (id, group_id, starts_at, ends_at, title_ar, title_en, location_ar, location_en, created_at, updated_at)
  on public.group_sessions to anon, authenticated;
grant insert, update, delete on public.group_sessions to authenticated;

grant select, insert on public.enrollments to authenticated;
grant update (status, amount_due_lyd, staff_note) on public.enrollments to authenticated;

grant select on public.payments to authenticated;
grant insert (enrollment_id, amount_lyd, method, provider, reference, paid_on, payer_note, status, review_note, recorded_by)
  on public.payments to authenticated;
grant update (status, review_note) on public.payments to authenticated;

grant select on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;
