-- Users screen: enable or disable an account, and record the deletion of one.
--
-- profiles.is_active is deliberately not a column clients may write (a user could re-enable
-- themselves through "update own"), so an administrator changes it through this function.
-- The existing triggers still protect the last administrator and write the audit record.
create or replace function public.admin_set_user_active(p_user uuid, p_active boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.has_permission('users.manage') then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if p_user = (select auth.uid()) then
    raise exception 'You cannot change your own account' using errcode = '42501';
  end if;
  update public.profiles set is_active = p_active where id = p_user;
end;
$$;

revoke all on function public.admin_set_user_active(uuid, boolean) from public, anon;
grant execute on function public.admin_set_user_active(uuid, boolean) to authenticated;

-- The audit log only accepted insert, update and delete, so every record of a change to login
-- details was refused and manage-user stopped there.
alter table public.audit_logs drop constraint audit_logs_action_check;
alter table public.audit_logs add constraint audit_logs_action_check
  check (action in ('insert', 'update', 'delete', 'password_reset', 'email_change', 'force_password_change', 'user_delete'));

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
  if p_action not in ('password_reset', 'email_change', 'force_password_change', 'user_delete') then
    raise exception 'Invalid action' using errcode = '22023';
  end if;
  insert into public.audit_logs (actor_id, action, entity, entity_id)
  values ((select auth.uid()), p_action, 'credentials', p_user::text);
end;
$$;
