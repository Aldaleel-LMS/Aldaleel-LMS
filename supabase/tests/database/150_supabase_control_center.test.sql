-- Supabase Control Center: admin-only tables and stats (migration 20261206200000).
begin;
select plan(16);

-- The local stub has no storage schema or last_sign_in_at; add minimal stand-ins
-- so the guarded code paths run too (rolled back at the end).
do $$
begin
  if not exists (select 1 from information_schema.columns
                 where table_schema = 'auth' and table_name = 'users' and column_name = 'last_sign_in_at') then
    alter table auth.users add column last_sign_in_at timestamptz;
  end if;
  if to_regclass('storage.buckets') is null then
    create schema if not exists storage;
    create table storage.buckets (id text primary key, name text not null, public boolean default false, file_size_limit bigint);
    create table storage.objects (
      id uuid primary key default gen_random_uuid(), bucket_id text, name text,
      metadata jsonb, created_at timestamptz default now());
  end if;
end $$;
insert into storage.buckets (id, name) values ('course-files', 'course-files'), ('exam-assets', 'exam-assets');
-- Buckets a migration created (course-logos) are listed too.
select set_config('test.bucket_count', (select count(*)::text from storage.buckets), false);
insert into storage.objects (bucket_id, name, metadata) values
  ('course-files', 'a.pdf', '{"size": 1000}'), ('course-files', 'b.pdf', '{"size": 3000}'),
  ('exam-assets', 'c.png', '{"size": 500}');

insert into auth.users (id, email, last_sign_in_at) values
  ('f9000000-0000-0000-0000-000000000001', 'sc-admin@test.local', now()),
  ('f9000000-0000-0000-0000-000000000002', 'sc-student@test.local', now() - interval '90 days');
insert into public.user_roles (user_id, role_code) values ('f9000000-0000-0000-0000-000000000001', 'admin');

create function pg_temp.as_user(p uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', p, 'role', 'authenticated')::text, true);
end $$;
grant execute on all functions in schema pg_temp to anon, authenticated;

select is((select count(*)::int from public.supabase_monitor_settings), 1, 'settings row exists');
select is((select thresholds from public.supabase_monitor_settings), '{70,85,95,100}'::smallint[], 'default thresholds');
select throws_ok($$ update public.supabase_monitor_settings set thresholds = '{120}' $$, '23514', null, 'thresholds above 100 rejected');
select throws_ok($$ update public.supabase_monitor_settings set billing_cycle_day = 31 $$, '23514', null, 'cycle day above 28 rejected');

-- ---------------------------------------------------------------- student
select pg_temp.as_user('f9000000-0000-0000-0000-000000000002');
select throws_ok($$ select public.admin_supabase_db_stats() $$, '42501', null, 'student cannot read stats');
select is_empty($$ select * from public.supabase_monitor_settings $$, 'student sees no settings');
select throws_ok($$ insert into public.supabase_usage_snapshots (payload) values ('{}') $$, '42501', null, 'student cannot write snapshots');
select throws_ok($$ insert into public.supabase_usage_daily (day, metric, value, kind) values (current_date, 'x', 1, 'live') $$,
  '42501', null, 'student cannot write history');

-- ---------------------------------------------------------------- admin
select pg_temp.as_user('f9000000-0000-0000-0000-000000000001');
select ok((public.admin_supabase_db_stats() -> 'gauges' ->> 'db_size_bytes')::numeric > 0, 'admin reads database size');
select is((public.admin_supabase_db_stats() -> 'gauges' ->> 'storage_bytes')::numeric, 4500::numeric, 'storage bytes summed from objects');
select is((public.admin_supabase_db_stats(now() - interval '1 day') -> 'auth' ->> 'mau_calculated')::int, 1, 'MAU counts sign-ins in the cycle');
select is(jsonb_array_length(public.admin_supabase_db_stats() -> 'storage' -> 'buckets'),
  current_setting('test.bucket_count')::int, 'per-bucket usage listed');
select is((public.admin_supabase_db_stats() -> 'storage' -> 'largest_files' -> 0 ->> 'name'), 'b.pdf', 'largest file first');
select lives_ok($$ update public.supabase_monitor_settings set thresholds = '{50,90}', billing_cycle_day = 12 $$, 'admin updates settings');
select lives_ok($$ insert into public.supabase_usage_daily (day, metric, value, kind) values (current_date, 'egress_bytes', 10, 'estimated') $$,
  'admin writes history');
select lives_ok($$ insert into public.supabase_usage_snapshots (payload) values ('{"ok":true}') $$, 'admin writes snapshot');

select * from finish();
rollback;
