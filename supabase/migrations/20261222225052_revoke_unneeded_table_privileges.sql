-- Phase 1 audit finding: least privilege on table grants.
-- Some tables (course_packages, package_events, package_subscriptions, supabase_monitor_settings,
-- supabase_usage_daily, supabase_usage_snapshots) carried TRUNCATE, TRIGGER and REFERENCES for the
-- API roles. RLS does not guard TRUNCATE. The app never needs these privileges. This migration only
-- removes them: no data, policy or table changes, and the roles keep SELECT/INSERT/UPDATE/DELETE as before.
revoke truncate, trigger, references on
  public.course_packages, public.package_events, public.package_subscriptions,
  public.supabase_monitor_settings, public.supabase_usage_daily, public.supabase_usage_snapshots
from anon, authenticated;
