-- =============================================================================
-- Phase 9: admin dashboard, course ratings, and the AI tutor's daily allowance.
--
-- * course_ratings: a trainee rates a course they are (or were) actively enrolled in.
-- * ai_usage: one row per person and Tripoli day. The counter is claimed atomically
--   before each tutor message; the 31st message of the day is refused. No chat text
--   is stored anywhere.
-- * admin_dashboard(): the overview figures, each a plain count of real rows.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Course ratings
-- -----------------------------------------------------------------------------
create table public.course_ratings (
  id             uuid primary key default gen_random_uuid(),
  enrollment_id  uuid not null unique references public.enrollments (id) on delete cascade,
  user_id        uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  rating         smallint not null check (rating between 1 and 5),
  comment        text check (char_length(comment) <= 1000),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index course_ratings_user_idx on public.course_ratings (user_id);

create or replace function private.check_rating()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- The rater is always the enrollment's owner, and only active or finished
  -- registrations can be rated.
  select e.user_id into new.user_id
  from public.enrollments e
  where e.id = new.enrollment_id and e.status in ('confirmed', 'completed');
  if new.user_id is null then
    raise exception 'This registration cannot be rated' using errcode = 'P0001', hint = 'rating_not_allowed';
  end if;
  if tg_op = 'UPDATE' and new.enrollment_id <> old.enrollment_id then
    raise exception 'A rating cannot move' using errcode = 'P0001', hint = 'rating_not_allowed';
  end if;
  return new;
end;
$$;
revoke all on function private.check_rating() from public;

create trigger course_ratings_check before insert or update on public.course_ratings
  for each row execute function private.check_rating();
create trigger course_ratings_updated_at before update on public.course_ratings
  for each row execute function private.set_updated_at();
create trigger course_ratings_audit after insert or update or delete on public.course_ratings
  for each row execute function private.audit_row('id');

alter table public.course_ratings enable row level security;
create policy "course_ratings: owner or staff read" on public.course_ratings
  for select to authenticated
  using (user_id = (select auth.uid()) or (select private.has_permission('catalog.manage')));
create policy "course_ratings: owner rates" on public.course_ratings
  for insert to authenticated
  with check ((select private.owns_enrollment(enrollment_id)));
create policy "course_ratings: owner edits" on public.course_ratings
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check ((select private.owns_enrollment(enrollment_id)));
create policy "course_ratings: owner or staff delete" on public.course_ratings
  for delete to authenticated
  using (user_id = (select auth.uid()) or (select private.has_permission('catalog.manage')));

revoke all on public.course_ratings from anon, authenticated;
grant select, delete on public.course_ratings to authenticated;
grant insert (enrollment_id, rating, comment) on public.course_ratings to authenticated;
grant update (rating, comment) on public.course_ratings to authenticated;

-- -----------------------------------------------------------------------------
-- AI tutor usage (counts only; never the conversation)
-- -----------------------------------------------------------------------------
create table public.ai_usage (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references public.profiles (id) on delete cascade,
  usage_date     date not null default (now() at time zone 'Africa/Tripoli')::date,
  message_count  integer not null default 0 check (message_count between 0 and 30),
  tokens_in      integer not null default 0 check (tokens_in >= 0),
  tokens_out     integer not null default 0 check (tokens_out >= 0),
  unique (user_id, usage_date)
);
create index ai_usage_date_idx on public.ai_usage (usage_date);

alter table public.ai_usage enable row level security;
create policy "ai_usage: owner or staff read" on public.ai_usage
  for select to authenticated
  using (user_id = (select auth.uid()) or (select private.has_permission('settings.manage')));
-- Writes only through the functions below.
revoke all on public.ai_usage from anon, authenticated;
grant select on public.ai_usage to authenticated;

-- Who may use the tutor: staff, trainers, and trainees with an active or finished registration.
create or replace function private.can_use_tutor()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (select auth.uid()) is not null
    and exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.is_active)
    and (
      private.has_role('admin') or private.has_role('trainer')
      or exists (select 1 from public.enrollments e
                 where e.user_id = (select auth.uid()) and e.status in ('confirmed', 'completed'))
    );
$$;
revoke all on function private.can_use_tutor() from public;
grant execute on function private.can_use_tutor() to authenticated;

create or replace function public.ai_usage_today()
returns table (eligible boolean, used integer, daily_limit integer)
language sql
stable
security definer
set search_path = ''
as $$
  select private.can_use_tutor(),
         coalesce((select u.message_count from public.ai_usage u
                   where u.user_id = (select auth.uid())
                     and u.usage_date = (now() at time zone 'Africa/Tripoli')::date), 0),
         30;
$$;
revoke all on function public.ai_usage_today() from public;
grant execute on function public.ai_usage_today() to authenticated;

-- Claims one message from today's allowance. Concurrent calls are serialised by the
-- unique row, so two requests can never both take the 30th message.
create or replace function public.ai_claim_message()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  if not private.can_use_tutor() then
    raise exception 'The tutor is not available for this account' using errcode = '42501', hint = 'tutor_not_eligible';
  end if;
  insert into public.ai_usage as u (user_id, message_count)
  values ((select auth.uid()), 1)
  on conflict (user_id, usage_date) do update
    set message_count = u.message_count + 1
    where u.message_count < 30
  returning u.message_count into v_count;
  if v_count is null then
    raise exception 'Daily tutor limit reached' using errcode = 'P0001', hint = 'ai_daily_limit';
  end if;
  return 30 - v_count;
end;
$$;
revoke all on function public.ai_claim_message() from public;
grant execute on function public.ai_claim_message() to authenticated;

-- Adds token counts to today's row (statistics only; values are clamped).
create or replace function public.ai_record_tokens(p_in integer, p_out integer)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.ai_usage
  set tokens_in = tokens_in + least(greatest(coalesce(p_in, 0), 0), 200000),
      tokens_out = tokens_out + least(greatest(coalesce(p_out, 0), 0), 64000)
  where user_id = (select auth.uid())
    and usage_date = (now() at time zone 'Africa/Tripoli')::date
    and message_count > 0;
$$;
revoke all on function public.ai_record_tokens(integer, integer) from public;
grant execute on function public.ai_record_tokens(integer, integer) to authenticated;

-- Daily totals for the admin tutor page: no names, no text.
create or replace function public.admin_ai_usage(p_days integer default 14)
returns table (usage_date date, users integer, messages integer, tokens_in bigint, tokens_out bigint)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.has_permission('settings.manage') then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  return query
    select u.usage_date, count(*)::int, sum(u.message_count)::int, sum(u.tokens_in)::bigint, sum(u.tokens_out)::bigint
    from public.ai_usage u
    where u.usage_date > (now() at time zone 'Africa/Tripoli')::date - least(greatest(p_days, 1), 90)
    group by u.usage_date
    order by u.usage_date desc;
end;
$$;
revoke all on function public.admin_ai_usage(integer) from public;
grant execute on function public.admin_ai_usage(integer) to authenticated;

-- -----------------------------------------------------------------------------
-- Admin overview figures. Dates are Tripoli calendar days, both ends included.
-- p_course narrows registration, payment, exam, certificate and rating figures.
-- -----------------------------------------------------------------------------
create or replace function public.admin_dashboard(p_from date, p_to date, p_course uuid default null)
returns table (metric text, value numeric)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_from timestamptz := (coalesce(p_from, '2000-01-01')::timestamp) at time zone 'Africa/Tripoli';
  v_to   timestamptz := ((coalesce(p_to, (now() at time zone 'Africa/Tripoli')::date) + 1)::timestamp) at time zone 'Africa/Tripoli';
begin
  if not private.has_role('admin') then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  return query
  with e as (
    select en.* from public.enrollments en
    join public.course_groups g on g.id = en.group_id
    where p_course is null or g.course_id = p_course
  )
  select 'new_users', count(*)::numeric from public.profiles p
    where p.created_at >= v_from and p.created_at < v_to and p_course is null
  union all select 'enrollments', count(*) from e where e.created_at >= v_from and e.created_at < v_to
  union all select 'enrollments_pending', count(*) from e where e.created_at >= v_from and e.created_at < v_to and e.status = 'pending'
  union all select 'enrollments_confirmed', count(*) from e where e.created_at >= v_from and e.created_at < v_to and e.status = 'confirmed'
  union all select 'enrollments_completed', count(*) from e where e.created_at >= v_from and e.created_at < v_to and e.status = 'completed'
  union all select 'enrollments_cancelled', count(*) from e where e.created_at >= v_from and e.created_at < v_to and e.status = 'cancelled'
  union all select 'payments_pending', count(*) from public.payments pa join e on e.id = pa.enrollment_id
    where pa.status = 'pending'
  union all select 'payments_approved', count(*) from public.payments pa join e on e.id = pa.enrollment_id
    where pa.status = 'approved' and coalesce(pa.reviewed_at, pa.created_at) >= v_from and coalesce(pa.reviewed_at, pa.created_at) < v_to
  union all select 'revenue_lyd', coalesce(sum(pa.amount_lyd), 0) from public.payments pa join e on e.id = pa.enrollment_id
    where pa.status = 'approved' and coalesce(pa.reviewed_at, pa.created_at) >= v_from and coalesce(pa.reviewed_at, pa.created_at) < v_to
  union all select 'open_groups', count(*) from public.course_groups g
    where g.status = 'open' and (p_course is null or g.course_id = p_course)
  union all select 'exam_attempts', count(*) from public.exam_attempts a
    join public.exams x on x.id = a.exam_id
    where a.status = 'submitted' and a.submitted_at >= v_from and a.submitted_at < v_to
      and (p_course is null or x.course_id = p_course)
  union all select 'exam_passed', count(*) from public.exam_attempts a
    join public.exams x on x.id = a.exam_id
    where a.status = 'submitted' and a.passed and a.submitted_at >= v_from and a.submitted_at < v_to
      and (p_course is null or x.course_id = p_course)
  union all select 'certificates', count(*) from public.issued_certificates c join e on e.id = c.enrollment_id
    where c.revoked_at is null and c.issued_at >= v_from and c.issued_at < v_to
  union all select 'ratings', count(*) from public.course_ratings r join e on e.id = r.enrollment_id
    where r.created_at >= v_from and r.created_at < v_to
  union all select 'rating_average', round(avg(r.rating), 1) from public.course_ratings r join e on e.id = r.enrollment_id
    where r.created_at >= v_from and r.created_at < v_to
  union all select 'requests_new', (
      (select count(*) from public.contact_requests q where q.status = 'new' and q.created_at >= v_from and q.created_at < v_to)
    + (select count(*) from public.registration_requests q where q.status = 'new' and q.created_at >= v_from and q.created_at < v_to
         and (p_course is null or q.course_id = p_course))
    + (select count(*) from public.quotation_requests q where q.status = 'new' and q.created_at >= v_from and q.created_at < v_to))::numeric
  union all select 'ai_messages', coalesce(sum(u.message_count), 0) from public.ai_usage u
    where u.usage_date between coalesce(p_from, '2000-01-01') and coalesce(p_to, (now() at time zone 'Africa/Tripoli')::date)
      and p_course is null;
end;
$$;
revoke all on function public.admin_dashboard(date, date, uuid) from public;
grant execute on function public.admin_dashboard(date, date, uuid) to authenticated;
