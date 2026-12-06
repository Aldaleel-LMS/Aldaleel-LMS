-- Supabase Control Center (Admin > Site settings > SUPABASE).
-- Additive only: three new admin-only tables and read-only stats functions.
-- Nothing here changes existing tables, policies, roles or data.
--
--   supabase_monitor_settings  one row: alert thresholds, billing-cycle day, manual plan
--   supabase_usage_snapshots   the last successful sync of the supabase-usage Edge Function
--   supabase_usage_daily       one value per day and metric, for history charts and forecasts
--
-- Privileged tokens (Management API, secret keys) never touch the database: the Edge
-- Function holds them as secrets and writes only the figures it fetched.

-- =============================================================================
-- Settings
-- =============================================================================
create table public.supabase_monitor_settings (
  id                smallint primary key default 1 check (id = 1),
  alerts_enabled    boolean not null default true,
  thresholds        smallint[] not null default '{70,85,95,100}'
                    check (cardinality(thresholds) between 1 and 6
                           and 0 < all (thresholds) and 100 >= all (thresholds)),
  billing_cycle_day smallint check (billing_cycle_day between 1 and 28),
  plan_override     text check (plan_override in ('free', 'pro', 'team')),
  updated_at        timestamptz not null default now(),
  updated_by        uuid default auth.uid()
);
comment on table public.supabase_monitor_settings is
  'Supabase Control Center settings. billing_cycle_day and plan_override are entered by an admin when the Management API cannot supply them.';

insert into public.supabase_monitor_settings (id) values (1) on conflict do nothing;

create trigger supabase_monitor_settings_updated_at
  before update on public.supabase_monitor_settings
  for each row execute function private.set_updated_at();

create trigger supabase_monitor_settings_audit
  after insert or update or delete on public.supabase_monitor_settings
  for each row execute function private.audit_row('id');

-- =============================================================================
-- Snapshots of the last sync (payload is what the Edge Function returned)
-- =============================================================================
create table public.supabase_usage_snapshots (
  id         bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  payload    jsonb not null,
  alerts     jsonb not null default '[]'::jsonb
);
create index supabase_usage_snapshots_created_idx on public.supabase_usage_snapshots (created_at desc);

-- =============================================================================
-- Daily history. kind says where the number came from:
--   live        read directly from Postgres or the Management API
--   calculated  derived from live figures (e.g. MAU from last sign-in times)
--   estimated   partial source (e.g. egress from log content-length headers)
-- =============================================================================
create table public.supabase_usage_daily (
  day        date not null,
  metric     text not null check (metric ~ '^[a-z0-9_]{1,64}$'),
  value      numeric not null check (value >= 0),
  kind       text not null check (kind in ('live', 'calculated', 'estimated')),
  updated_at timestamptz not null default now(),
  primary key (day, metric)
);
create index supabase_usage_daily_metric_idx on public.supabase_usage_daily (metric, day desc);

-- =============================================================================
-- RLS: administrators only
-- =============================================================================
alter table public.supabase_monitor_settings enable row level security;
alter table public.supabase_usage_snapshots  enable row level security;
alter table public.supabase_usage_daily      enable row level security;

create policy supabase_monitor_settings_admin_read on public.supabase_monitor_settings
  for select to authenticated using ((select private.has_role('admin')));
create policy supabase_monitor_settings_admin_update on public.supabase_monitor_settings
  for update to authenticated
  using ((select private.has_role('admin')))
  with check ((select private.has_role('admin')));

create policy supabase_usage_snapshots_admin_read on public.supabase_usage_snapshots
  for select to authenticated using ((select private.has_role('admin')));
create policy supabase_usage_snapshots_admin_insert on public.supabase_usage_snapshots
  for insert to authenticated with check ((select private.has_role('admin')));
create policy supabase_usage_snapshots_admin_delete on public.supabase_usage_snapshots
  for delete to authenticated using ((select private.has_role('admin')));

create policy supabase_usage_daily_admin_read on public.supabase_usage_daily
  for select to authenticated using ((select private.has_role('admin')));
create policy supabase_usage_daily_admin_insert on public.supabase_usage_daily
  for insert to authenticated with check ((select private.has_role('admin')));
create policy supabase_usage_daily_admin_update on public.supabase_usage_daily
  for update to authenticated
  using ((select private.has_role('admin')))
  with check ((select private.has_role('admin')));

revoke all on public.supabase_monitor_settings, public.supabase_usage_snapshots, public.supabase_usage_daily from anon;

-- =============================================================================
-- Gauges read straight from Postgres (shared by the admin RPC and the daily job)
-- =============================================================================
create or replace function private.supabase_db_gauges()
returns table (metric text, value numeric)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  return query select 'db_size_bytes'::text, pg_catalog.pg_database_size(pg_catalog.current_database())::numeric;
  return query select 'auth_users'::text, (select count(*) from auth.users)::numeric;
  if to_regclass('storage.objects') is not null then
    return query execute $q$
      select 'storage_bytes'::text, coalesce(sum((o.metadata ->> 'size')::numeric), 0)
      from storage.objects o
      union all
      select 'storage_objects'::text, count(*)::numeric from storage.objects
    $q$;
  end if;
end;
$$;
revoke all on function private.supabase_db_gauges() from public;

-- Daily job: keeps history growing even on days nobody opens the page.
create or replace function private.capture_supabase_db_daily()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_day date := (now() at time zone 'utc')::date;
begin
  insert into public.supabase_usage_daily (day, metric, value, kind, updated_at)
  select v_day, g.metric, g.value, 'live', now() from private.supabase_db_gauges() g
  on conflict (day, metric) do update set value = excluded.value, kind = excluded.kind, updated_at = now();

  insert into public.supabase_usage_daily (day, metric, value, kind, updated_at)
  select v_day - 1, 'auth_signups', count(*), 'live', now()
  from auth.users u
  where u.created_at >= (v_day - 1)::timestamp at time zone 'utc'
    and u.created_at <  v_day::timestamp at time zone 'utc'
  on conflict (day, metric) do update set value = excluded.value, updated_at = now();
end;
$$;
revoke all on function private.capture_supabase_db_daily() from public;

do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    execute $cmd$select cron.schedule('supabase-usage-daily', '55 23 * * *',
                                      'select private.capture_supabase_db_daily()')$cmd$;
  end if;
end;
$$;

-- =============================================================================
-- Admin RPC: everything the database itself can tell about usage and performance.
-- p_cycle_start: start of the billing cycle (for MAU); defaults to the calendar month.
-- =============================================================================
create or replace function public.admin_supabase_db_stats(p_cycle_start timestamptz default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_cycle  timestamptz := coalesce(p_cycle_start, date_trunc('month', now() at time zone 'utc') at time zone 'utc');
  v_result jsonb;
  v_part   jsonb;
begin
  if not private.has_role('admin') then
    raise exception 'Not allowed' using errcode = '42501';
  end if;

  select jsonb_build_object(
    'generated_at', now(),
    'cycle_start', v_cycle,
    'gauges', (select jsonb_object_agg(g.metric, g.value) from private.supabase_db_gauges() g),
    'database', jsonb_build_object(
      'version', pg_catalog.current_setting('server_version'),
      'max_connections', pg_catalog.current_setting('max_connections')::int,
      'connections', (
        select coalesce(jsonb_object_agg(s.state, s.n), '{}'::jsonb)
        from (select coalesce(a.state, 'background') as state, count(*) as n
              from pg_catalog.pg_stat_activity a
              where a.datname = pg_catalog.current_database()
              group by 1) s),
      'cache_hit_ratio', (
        select round(100.0 * sum(d.blks_hit) / nullif(sum(d.blks_hit) + sum(d.blks_read), 0), 2)
        from pg_catalog.pg_stat_database d where d.datname = pg_catalog.current_database()),
      'xact_commit', (select d.xact_commit from pg_catalog.pg_stat_database d where d.datname = pg_catalog.current_database()),
      'xact_rollback', (select d.xact_rollback from pg_catalog.pg_stat_database d where d.datname = pg_catalog.current_database()),
      'deadlocks', (select d.deadlocks from pg_catalog.pg_stat_database d where d.datname = pg_catalog.current_database()),
      'stats_reset', (select d.stats_reset from pg_catalog.pg_stat_database d where d.datname = pg_catalog.current_database()),
      'largest_tables', (
        select coalesce(jsonb_agg(t order by t.bytes desc), '[]'::jsonb)
        from (select n.nspname || '.' || c.relname as name, pg_catalog.pg_total_relation_size(c.oid) as bytes,
                     c.reltuples::bigint as rows_estimate
              from pg_catalog.pg_class c join pg_catalog.pg_namespace n on n.oid = c.relnamespace
              where c.relkind = 'r' and n.nspname not in ('pg_catalog', 'information_schema', 'pg_toast')
              order by pg_catalog.pg_total_relation_size(c.oid) desc limit 10) t)
    ),
    'auth', jsonb_build_object(
      'total_users', (select count(*) from auth.users),
      'confirmed_users', (select count(*) from auth.users u where u.email_confirmed_at is not null),
      'signups_cycle', (select count(*) from auth.users u where u.created_at >= v_cycle),
      'signups_30d', (
        select coalesce(jsonb_agg(jsonb_build_object('day', d.day, 'value', d.n) order by d.day), '[]'::jsonb)
        from (select (u.created_at at time zone 'utc')::date as day, count(*) as n
              from auth.users u where u.created_at >= now() - interval '30 days' group by 1) d)
    )
  ) into v_result;

  -- MAU: users whose last sign-in falls in the cycle (Supabase also counts token refreshes,
  -- so this is a lower bound and is labelled "calculated" in the UI).
  if exists (select 1 from information_schema.columns
             where table_schema = 'auth' and table_name = 'users' and column_name = 'last_sign_in_at') then
    execute 'select to_jsonb(count(*)) from auth.users u where u.last_sign_in_at >= $1' into v_part using v_cycle;
    v_result := jsonb_set(v_result, '{auth,mau_calculated}', v_part);
  end if;

  if to_regclass('storage.buckets') is not null and to_regclass('storage.objects') is not null then
    execute $q$
      select jsonb_build_object(
        'buckets', coalesce((
          select jsonb_agg(jsonb_build_object(
                   'id', b.id, 'public', b.public, 'file_size_limit', b.file_size_limit,
                   'objects', coalesce(s.n, 0), 'bytes', coalesce(s.bytes, 0)) order by b.id)
          from storage.buckets b
          left join (select o.bucket_id, count(*) as n, sum((o.metadata ->> 'size')::numeric) as bytes
                     from storage.objects o group by o.bucket_id) s on s.bucket_id = b.id), '[]'::jsonb),
        'largest_files', coalesce((
          select jsonb_agg(f order by f.bytes desc)
          from (select o.bucket_id as bucket, o.name, (o.metadata ->> 'size')::numeric as bytes, o.created_at
                from storage.objects o
                where o.metadata ? 'size'
                order by (o.metadata ->> 'size')::numeric desc nulls last limit 10) f), '[]'::jsonb))
    $q$ into v_part;
    v_result := v_result || jsonb_build_object('storage', v_part);
  end if;

  if to_regclass('extensions.pg_stat_statements') is not null then
    begin
      execute $q$
        select coalesce(jsonb_agg(q order by q.total_ms desc), '[]'::jsonb)
        from (select left(regexp_replace(s.query, '\s+', ' ', 'g'), 240) as query, s.calls,
                     round(s.total_exec_time::numeric, 1) as total_ms,
                     round(s.mean_exec_time::numeric, 2) as mean_ms, s.rows
              from extensions.pg_stat_statements s
              join pg_catalog.pg_database d on d.oid = s.dbid and d.datname = pg_catalog.current_database()
              order by s.total_exec_time desc limit 10) q
      $q$ into v_part;
      v_result := jsonb_set(v_result, '{database,top_queries}', v_part);
    exception when others then
      null; -- query stats unavailable: the UI shows them as unavailable
    end;
  end if;

  return v_result;
end;
$$;
revoke all on function public.admin_supabase_db_stats(timestamptz) from public;
grant execute on function public.admin_supabase_db_stats(timestamptz) to authenticated;
