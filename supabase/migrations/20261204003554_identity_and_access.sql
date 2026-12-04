-- =============================================================================
-- 0001 · Identity and access
-- Profiles, roles, permissions, user roles, site settings and the audit log.
-- Every table has RLS enabled. Helper functions live in the "private" schema,
-- which is not exposed through the Data API.
-- =============================================================================

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated, service_role;

-- -----------------------------------------------------------------------------
-- Shared trigger: keep updated_at current
-- -----------------------------------------------------------------------------
create or replace function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- Roles and permissions (reference data)
-- -----------------------------------------------------------------------------
create table public.roles (
  code        text primary key check (code in ('student', 'trainer', 'org_admin', 'admin')),
  name_ar     text not null,
  name_en     text not null,
  created_at  timestamptz not null default now()
);
comment on table public.roles is 'Platform roles. "visitor" is the absence of a session, so it has no row.';

create table public.permissions (
  code            text primary key check (code ~ '^[a-z_]+\.[a-z_]+$'),
  module          text not null,
  description_ar  text not null,
  description_en  text not null,
  created_at      timestamptz not null default now()
);

create table public.role_permissions (
  role_code        text not null references public.roles (code) on delete cascade,
  permission_code  text not null references public.permissions (code) on delete cascade,
  primary key (role_code, permission_code)
);
create index role_permissions_permission_idx on public.role_permissions (permission_code);

-- -----------------------------------------------------------------------------
-- Profiles (1:1 with auth.users)
-- -----------------------------------------------------------------------------
create table public.profiles (
  id            uuid primary key references auth.users (id) on delete cascade,
  full_name_ar  text check (char_length(full_name_ar) <= 120),
  full_name_en  text check (char_length(full_name_en) <= 120),
  phone         text check (phone ~ '^\+?[0-9 ]{7,20}$'),
  locale        text not null default 'ar' check (locale in ('ar', 'en')),
  avatar_path   text,
  is_active     boolean not null default true,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function private.set_updated_at();

-- -----------------------------------------------------------------------------
-- User roles (many-to-many)
-- -----------------------------------------------------------------------------
create table public.user_roles (
  user_id     uuid not null references public.profiles (id) on delete cascade,
  role_code   text not null references public.roles (code),
  granted_by  uuid references public.profiles (id) on delete set null,
  granted_at  timestamptz not null default now(),
  primary key (user_id, role_code)
);
create index user_roles_role_idx on public.user_roles (role_code);

create or replace function private.stamp_granted_by()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (select auth.uid()) is not null then
    new.granted_by := (select auth.uid());
  end if;
  return new;
end;
$$;

create trigger user_roles_stamp_granted_by
  before insert on public.user_roles
  for each row execute function private.stamp_granted_by();

-- -----------------------------------------------------------------------------
-- Site settings (bilingual key/value)
-- -----------------------------------------------------------------------------
create table public.site_settings (
  key         text primary key check (key ~ '^[a-z0-9_.]+$'),
  value_ar    text,
  value_en    text,
  is_public   boolean not null default false,
  updated_at  timestamptz not null default now(),
  updated_by  uuid references public.profiles (id) on delete set null
);

create trigger site_settings_set_updated_at
  before update on public.site_settings
  for each row execute function private.set_updated_at();

-- -----------------------------------------------------------------------------
-- Audit log (insert-only, written by triggers)
-- -----------------------------------------------------------------------------
create table public.audit_logs (
  id          bigint generated always as identity primary key,
  actor_id    uuid,
  action      text not null check (action in ('insert', 'update', 'delete')),
  entity      text not null,
  entity_id   text,
  before      jsonb,
  after       jsonb,
  created_at  timestamptz not null default now()
);
create index audit_logs_entity_idx on public.audit_logs (entity, entity_id);
create index audit_logs_actor_idx on public.audit_logs (actor_id, created_at desc);
create index audit_logs_created_idx on public.audit_logs (created_at desc);

-- =============================================================================
-- Helper functions (security definer, fixed search_path)
-- =============================================================================

create or replace function private.has_role(p_role text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.user_roles ur
    join public.profiles p on p.id = ur.user_id
    where ur.user_id = (select auth.uid())
      and ur.role_code = p_role
      and p.is_active
  );
$$;

create or replace function private.has_permission(p_permission text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.user_roles ur
    join public.profiles p on p.id = ur.user_id
    join public.role_permissions rp on rp.role_code = ur.role_code
    where ur.user_id = (select auth.uid())
      and rp.permission_code = p_permission
      and p.is_active
  );
$$;

revoke all on function private.has_role(text) from public;
revoke all on function private.has_permission(text) from public;
grant execute on function private.has_role(text) to authenticated, service_role;
grant execute on function private.has_permission(text) to authenticated, service_role;

-- New auth user -> profile + default "student" role
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_locale text := coalesce(new.raw_user_meta_data ->> 'locale', 'ar');
begin
  if v_locale not in ('ar', 'en') then
    v_locale := 'ar';
  end if;

  insert into public.profiles (id, full_name_ar, full_name_en, locale)
  values (
    new.id,
    nullif(left(new.raw_user_meta_data ->> 'full_name_ar', 120), ''),
    nullif(left(new.raw_user_meta_data ->> 'full_name_en', 120), ''),
    v_locale
  );

  insert into public.user_roles (user_id, role_code) values (new.id, 'student');
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- Never remove the last active admin
create or replace function private.protect_last_admin()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.role_code = 'admin'
     and (tg_op = 'DELETE' or new.role_code <> 'admin' or new.user_id <> old.user_id)
     and not exists (
       select 1
       from public.user_roles ur
       join public.profiles p on p.id = ur.user_id
       where ur.role_code = 'admin'
         and ur.user_id <> old.user_id
         and p.is_active
     )
  then
    raise exception 'Cannot remove the last active administrator'
      using errcode = 'P0001', hint = 'last_admin';
  end if;

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

create trigger user_roles_protect_last_admin
  before update or delete on public.user_roles
  for each row execute function private.protect_last_admin();

-- Deactivating the last active admin is blocked too
create or replace function private.protect_last_admin_deactivation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.is_active and not new.is_active
     and exists (select 1 from public.user_roles where user_id = old.id and role_code = 'admin')
     and not exists (
       select 1
       from public.user_roles ur
       join public.profiles p on p.id = ur.user_id
       where ur.role_code = 'admin'
         and ur.user_id <> old.id
         and p.is_active
     )
  then
    raise exception 'Cannot deactivate the last active administrator'
      using errcode = 'P0001', hint = 'last_admin';
  end if;
  return new;
end;
$$;

create trigger profiles_protect_last_admin
  before update of is_active on public.profiles
  for each row execute function private.protect_last_admin_deactivation();

-- Generic audit trigger
create or replace function private.audit_row()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_before jsonb;
  v_after  jsonb;
  v_id     text;
begin
  if tg_op in ('UPDATE', 'DELETE') then
    v_before := to_jsonb(old);
  end if;
  if tg_op in ('INSERT', 'UPDATE') then
    v_after := to_jsonb(new);
  end if;

  v_id := coalesce(
    v_after ->> tg_argv[0],
    v_before ->> tg_argv[0]
  );
  if tg_nargs > 1 then
    v_id := v_id || ':' || coalesce(v_after ->> tg_argv[1], v_before ->> tg_argv[1]);
  end if;

  insert into public.audit_logs (actor_id, action, entity, entity_id, before, after)
  values ((select auth.uid()), lower(tg_op), tg_table_name, v_id, v_before, v_after);

  return null;
end;
$$;

create trigger user_roles_audit
  after insert or update or delete on public.user_roles
  for each row execute function private.audit_row('user_id', 'role_code');

create trigger role_permissions_audit
  after insert or update or delete on public.role_permissions
  for each row execute function private.audit_row('role_code', 'permission_code');

create trigger site_settings_audit
  after insert or update or delete on public.site_settings
  for each row execute function private.audit_row('key');

create trigger profiles_audit_status
  after update of is_active on public.profiles
  for each row execute function private.audit_row('id');

-- =============================================================================
-- Row Level Security
-- =============================================================================

alter table public.roles            enable row level security;
alter table public.permissions      enable row level security;
alter table public.role_permissions enable row level security;
alter table public.profiles         enable row level security;
alter table public.user_roles       enable row level security;
alter table public.site_settings    enable row level security;
alter table public.audit_logs       enable row level security;

-- roles / permissions / role_permissions: readable by signed-in users, admin writes
create policy "roles: read for authenticated" on public.roles
  for select to authenticated using (true);
create policy "roles: admin manages" on public.roles
  for all to authenticated
  using ((select private.has_role('admin')))
  with check ((select private.has_role('admin')));

create policy "permissions: read for authenticated" on public.permissions
  for select to authenticated using (true);
create policy "permissions: admin manages" on public.permissions
  for all to authenticated
  using ((select private.has_role('admin')))
  with check ((select private.has_role('admin')));

create policy "role_permissions: read for authenticated" on public.role_permissions
  for select to authenticated using (true);
create policy "role_permissions: admin manages" on public.role_permissions
  for all to authenticated
  using ((select private.has_role('admin')))
  with check ((select private.has_role('admin')));

-- profiles: own row, or admin
create policy "profiles: read own" on public.profiles
  for select to authenticated using (id = (select auth.uid()));
create policy "profiles: admin reads all" on public.profiles
  for select to authenticated using ((select private.has_role('admin')));
create policy "profiles: update own" on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));
create policy "profiles: admin updates all" on public.profiles
  for update to authenticated
  using ((select private.has_role('admin')))
  with check ((select private.has_role('admin')));
-- Inserts come only from the signup trigger; deletes cascade from auth.users.

-- user_roles: users see their own roles; only admins grant or revoke
create policy "user_roles: read own" on public.user_roles
  for select to authenticated using (user_id = (select auth.uid()));
create policy "user_roles: admin reads all" on public.user_roles
  for select to authenticated using ((select private.has_role('admin')));
create policy "user_roles: admin grants" on public.user_roles
  for insert to authenticated with check ((select private.has_role('admin')));
create policy "user_roles: admin revokes" on public.user_roles
  for delete to authenticated using ((select private.has_role('admin')));

-- site_settings: public keys readable by everyone; admin manages
create policy "site_settings: read public" on public.site_settings
  for select to anon, authenticated using (is_public);
create policy "site_settings: admin manages" on public.site_settings
  for all to authenticated
  using ((select private.has_role('admin')))
  with check ((select private.has_role('admin')));

-- audit_logs: admin read only; nobody writes directly
create policy "audit_logs: admin reads" on public.audit_logs
  for select to authenticated using ((select private.has_role('admin')));

-- =============================================================================
-- Table and column privileges (defence in depth on top of RLS)
-- =============================================================================

revoke all on public.roles, public.permissions, public.role_permissions,
              public.profiles, public.user_roles, public.site_settings,
              public.audit_logs
  from anon, authenticated;

grant select on public.roles, public.permissions, public.role_permissions to authenticated;
grant insert, update, delete on public.roles, public.permissions, public.role_permissions to authenticated;

grant select on public.profiles to authenticated;
-- Users may edit only these columns of a profile; is_active goes through admin policy
grant update (full_name_ar, full_name_en, phone, locale, avatar_path) on public.profiles to authenticated;

grant select, insert, delete on public.user_roles to authenticated;

grant select on public.site_settings to anon, authenticated;
grant insert, update, delete on public.site_settings to authenticated;

grant select on public.audit_logs to authenticated;
