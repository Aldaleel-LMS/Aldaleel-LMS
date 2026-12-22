-- Phase 1 audit finding: least privilege on table grants.
-- Some tables (course_packages, package_events, package_subscriptions, supabase_monitor_settings,
-- supabase_usage_daily, supabase_usage_snapshots) carried TRUNCATE, TRIGGER and REFERENCES for the
-- API roles. RLS does not guard TRUNCATE. The app never needs these privileges. This migration only
-- removes them: no data, policy or table changes, and SELECT/INSERT/UPDATE/DELETE stay as before.
-- Tables that are missing in a database built from these files (the package tables exist only live
-- for now, see the phase 1 report) are skipped.
do $$
declare t text;
begin
  foreach t in array array['course_packages', 'package_events', 'package_subscriptions',
                           'supabase_monitor_settings', 'supabase_usage_daily', 'supabase_usage_snapshots']
  loop
    if to_regclass('public.' || t) is not null then
      execute format('revoke truncate, trigger, references on public.%I from anon, authenticated', t);
    end if;
  end loop;
end $$;
