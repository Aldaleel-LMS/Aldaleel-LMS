-- Phase 1 audit: capture live-only schema in the repo (course packages).
-- These objects already exist in the live database (all tables empty) but had no migration file, so a
-- database rebuilt from the files lacked them and lost package-based course access. This migration is
-- additive and idempotent: on the live database it only adds three missing foreign-key indexes (tables are
-- empty); on a fresh one it creates everything.
-- Nothing is dropped or deleted. private.has_course_access is restated exactly as it is live
-- (the previous version minus the package clause).

create table if not exists public.course_packages (
  id uuid not null default gen_random_uuid() primary key,
  course_id uuid not null references public.courses(id) on delete restrict,
  kind text not null check (kind = 'content'),
  title_ar text not null check (char_length(title_ar) between 1 and 200),
  title_en text not null check (char_length(title_en) between 1 and 200),
  price_lyd numeric(10,2) check (price_lyd >= 0),
  validity_days integer not null default 365 check (validity_days between 1 and 3650),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists course_packages_course_idx on public.course_packages (course_id, kind);

create table if not exists public.package_subscriptions (
  id uuid not null default gen_random_uuid() primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  package_id uuid not null references public.course_packages(id) on delete restrict,
  activated_at timestamptz,
  expires_at timestamptz,
  extension_count integer not null default 0 check (extension_count >= 0),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (user_id, package_id),
  check ((activated_at is null) = (expires_at is null))
);
create index if not exists package_subscriptions_user_idx on public.package_subscriptions (user_id);
-- Foreign keys without a covering index (performance advisor).
create index if not exists package_subscriptions_package_idx on public.package_subscriptions (package_id);
create index if not exists package_subscriptions_created_by_idx on public.package_subscriptions (created_by);

create table if not exists public.package_events (
  id bigint generated always as identity primary key,
  subscription_id uuid not null references public.package_subscriptions(id) on delete cascade,
  kind text not null check (kind in ('granted', 'activated', 'extended')),
  amount_lyd numeric(10,2) check (amount_lyd > 0),
  method text check (char_length(method) <= 40),
  reference text check (char_length(reference) <= 200),
  note text check (char_length(note) <= 2000),
  actor_id uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists package_events_subscription_idx on public.package_events (subscription_id, created_at);
create index if not exists package_events_actor_idx on public.package_events (actor_id);

alter table public.course_packages enable row level security;
alter table public.package_subscriptions enable row level security;
alter table public.package_events enable row level security;

-- Least privilege: the API roles keep only what the policies need.
revoke all on public.course_packages, public.package_subscriptions, public.package_events from anon, authenticated;
grant select, insert, update on public.course_packages to authenticated;
grant select on public.package_subscriptions, public.package_events to authenticated;

do $$
begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'course_packages' and policyname = 'course_packages: read') then
    create policy "course_packages: read" on public.course_packages for select to authenticated
      using (is_active
             or (select private.has_permission('catalog.manage'))
             or (select private.has_permission('registrations.manage')));
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'course_packages' and policyname = 'course_packages: managers insert') then
    create policy "course_packages: managers insert" on public.course_packages for insert to authenticated
      with check ((select private.has_permission('catalog.manage')));
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'course_packages' and policyname = 'course_packages: managers update') then
    create policy "course_packages: managers update" on public.course_packages for update to authenticated
      using ((select private.has_permission('catalog.manage')))
      with check ((select private.has_permission('catalog.manage')));
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'package_subscriptions' and policyname = 'package_subscriptions: read') then
    create policy "package_subscriptions: read" on public.package_subscriptions for select to authenticated
      using (user_id = (select auth.uid())
             or (select private.has_permission('registrations.manage'))
             or (select private.has_permission('payments.record')));
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'package_events' and policyname = 'package_events: read') then
    create policy "package_events: read" on public.package_events for select to authenticated
      using (exists (
        select 1 from public.package_subscriptions s
        where s.id = package_events.subscription_id
          and (s.user_id = (select auth.uid())
               or (select private.has_permission('registrations.manage'))
               or (select private.has_permission('payments.record')))));
  end if;
  if not exists (select 1 from pg_trigger where tgname = 'course_packages_audit') then
    create trigger course_packages_audit after insert or update or delete on public.course_packages
      for each row execute function private.audit_row('id');
  end if;
  if not exists (select 1 from pg_trigger where tgname = 'package_subscriptions_audit') then
    create trigger package_subscriptions_audit after insert or update or delete on public.package_subscriptions
      for each row execute function private.audit_row('id');
  end if;
  if not exists (select 1 from pg_trigger where tgname = 'course_packages_set_updated_at') then
    create trigger course_packages_set_updated_at before update on public.course_packages
      for each row execute function private.set_updated_at();
  end if;
end $$;

create or replace function private.has_package_access(p_course_id uuid, p_kinds text[])
returns boolean
language sql stable security definer set search_path = ''
as $$
  select (select auth.uid()) is not null and exists (
    select 1
    from public.package_subscriptions s
    join public.course_packages p on p.id = s.package_id
    where s.user_id = (select auth.uid())
      and p.course_id = p_course_id
      and p.kind = any (p_kinds)
      and s.expires_at > now()
  );
$$;
revoke all on function private.has_package_access(uuid, text[]) from public, anon;
grant execute on function private.has_package_access(uuid, text[]) to authenticated;

create or replace function private.has_course_access(p_course_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select (select auth.uid()) is not null and (
    exists (
      select 1 from public.enrollments e join public.course_groups g on g.id = e.group_id
      where g.course_id = p_course_id and e.user_id = (select auth.uid())
        and e.status in ('confirmed', 'completed')
    )
    or private.has_package_access(p_course_id, array['content'])
    or (private.has_permission('groups.teach') and exists (
      select 1 from public.group_trainers t join public.course_groups g on g.id = t.group_id
      where g.course_id = p_course_id and t.trainer_id = (select auth.uid())
    ))
    or private.has_permission('catalog.manage')
  );
$$;

create or replace function public.activate_package(p_subscription uuid)
returns timestamptz
language plpgsql security definer set search_path = ''
as $$
declare
  v_sub public.package_subscriptions%rowtype;
  v_days integer;
  v_exp  timestamptz;
begin
  select * into v_sub from public.package_subscriptions
   where id = p_subscription and user_id = (select auth.uid()) for update;
  if not found then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if v_sub.activated_at is not null then
    raise exception 'The package is already activated' using errcode = 'P0001', hint = 'already_activated';
  end if;
  select validity_days into v_days from public.course_packages where id = v_sub.package_id;
  v_exp := now() + make_interval(days => v_days);
  update public.package_subscriptions set activated_at = now(), expires_at = v_exp where id = v_sub.id;
  insert into public.package_events (subscription_id, kind, actor_id)
  values (v_sub.id, 'activated', (select auth.uid()));
  return v_exp;
end;
$$;

create or replace function public.registrar_grant_package(p_user uuid, p_package uuid, p_note text default null)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_pkg public.course_packages%rowtype;
  v_id  uuid;
begin
  if not private.has_permission('registrations.manage') then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if not private.is_trainee_account(p_user) then
    raise exception 'Only trainee accounts can hold a package' using errcode = 'P0001', hint = 'not_trainee';
  end if;
  select * into v_pkg from public.course_packages where id = p_package;
  if not found or not v_pkg.is_active then
    raise exception 'This package is not on sale' using errcode = 'P0001', hint = 'package_inactive';
  end if;
  if exists (select 1 from public.package_subscriptions where user_id = p_user and package_id = p_package) then
    raise exception 'The trainee already has this package' using errcode = 'P0001', hint = 'already_granted';
  end if;
  insert into public.package_subscriptions (user_id, package_id, created_by)
  values (p_user, p_package, (select auth.uid()))
  returning id into v_id;
  insert into public.package_events (subscription_id, kind, note, actor_id)
  values (v_id, 'granted', nullif(left(btrim(coalesce(p_note, '')), 2000), ''), (select auth.uid()));
  perform private.notify(p_user, 'package.granted',
    'تمت إضافة باقة إلى حسابك', 'A package was added to your account',
    v_pkg.title_ar || ': فعّلها عندما تكون مستعدًا للدراسة.',
    v_pkg.title_en || ': activate it when you are ready to study.',
    '/learn/packages');
  return v_id;
end;
$$;

create or replace function public.registrar_extend_package(
  p_subscription uuid, p_amount numeric, p_method text,
  p_reference text default null, p_note text default null)
returns timestamptz
language plpgsql security definer set search_path = ''
as $$
declare
  v_sub  public.package_subscriptions%rowtype;
  v_pkg  public.course_packages%rowtype;
  v_exp  timestamptz;
begin
  if not private.has_permission('payments.record') then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if p_amount is null or p_amount <= 0 then
    raise exception 'The verified amount is required' using errcode = '22023', hint = 'amount_required';
  end if;
  if nullif(btrim(coalesce(p_method, '')), '') is null then
    raise exception 'The payment method is required' using errcode = '22023', hint = 'method_required';
  end if;
  select * into v_sub from public.package_subscriptions where id = p_subscription for update;
  if not found then
    raise exception 'Subscription not found' using errcode = 'P0002';
  end if;
  if v_sub.activated_at is null then
    raise exception 'The trainee has not activated this package yet' using errcode = 'P0001', hint = 'not_activated';
  end if;
  select * into v_pkg from public.course_packages where id = v_sub.package_id;
  v_exp := greatest(v_sub.expires_at, now()) + make_interval(days => v_pkg.validity_days);
  update public.package_subscriptions
     set expires_at = v_exp, extension_count = extension_count + 1
   where id = v_sub.id;
  insert into public.package_events (subscription_id, kind, amount_lyd, method, reference, note, actor_id)
  values (v_sub.id, 'extended', p_amount, left(btrim(p_method), 40),
          nullif(left(btrim(coalesce(p_reference, '')), 200), ''),
          nullif(left(btrim(coalesce(p_note, '')), 2000), ''), (select auth.uid()));
  perform private.notify(v_sub.user_id, 'package.extended',
    'تم تمديد باقتك', 'Your package was extended',
    v_pkg.title_ar || ': صالحة حتى ' || to_char(v_exp at time zone 'Africa/Tripoli', 'YYYY-MM-DD'),
    v_pkg.title_en || ': valid until ' || to_char(v_exp at time zone 'Africa/Tripoli', 'YYYY-MM-DD'),
    '/learn/packages');
  return v_exp;
end;
$$;

revoke all on function public.activate_package(uuid) from public, anon;
revoke all on function public.registrar_grant_package(uuid, uuid, text) from public, anon;
revoke all on function public.registrar_extend_package(uuid, numeric, text, text, text) from public, anon;
grant execute on function public.activate_package(uuid) to authenticated;
grant execute on function public.registrar_grant_package(uuid, uuid, text) to authenticated;
grant execute on function public.registrar_extend_package(uuid, numeric, text, text, text) to authenticated;
