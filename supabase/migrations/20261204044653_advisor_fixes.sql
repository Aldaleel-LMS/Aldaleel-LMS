-- =============================================================================
-- 0003 · Fixes from the Supabase security and performance advisors
-- 1. Index the two foreign keys the advisor flagged.
-- 2. public.rls_auto_enable() is Supabase's own event-trigger function (it turns
--    RLS on for every new public table). It was created with the project, not by
--    us. Event triggers do not need EXECUTE, so revoking it from API roles only
--    removes the RPC endpoint the advisor warned about. The function is kept.
-- Deferred: the "multiple permissive policies" performance warning. Merging
-- those policies needs DROP POLICY statements; it is harmless at current scale
-- and will be folded into a later migration.
-- =============================================================================

create index if not exists user_roles_granted_by_idx on public.user_roles (granted_by);
create index if not exists site_settings_updated_by_idx on public.site_settings (updated_by);

do $$
begin
  if exists (
    select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'rls_auto_enable'
  ) then
    revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
  end if;
end;
$$;
