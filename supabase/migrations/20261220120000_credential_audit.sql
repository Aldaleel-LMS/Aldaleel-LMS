-- Credential changes an admin makes to another account (reset password, change email,
-- force a password change) are written to the audit log, by the manage-user Edge Function,
-- before the change is made. The service role has no grant on audit_logs, so the function
-- calls this RPC with the admin's own session; it checks the caller itself.

create or replace function public.admin_log_credential_change(p_user uuid, p_action text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.has_permission('users.manage') then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if p_action not in ('password_reset', 'email_change', 'force_password_change') then
    raise exception 'Invalid action' using errcode = '22023';
  end if;
  insert into public.audit_logs (actor_id, action, entity, entity_id)
  values ((select auth.uid()), p_action, 'credentials', p_user::text);
end;
$$;

revoke all on function public.admin_log_credential_change(uuid, text) from public, anon;
grant execute on function public.admin_log_credential_change(uuid, text) to authenticated;
