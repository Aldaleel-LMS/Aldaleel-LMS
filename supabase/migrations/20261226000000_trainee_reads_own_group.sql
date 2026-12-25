-- A trainee can read the group they are registered in, whatever its status. Without this a
-- registration in a draft group (the general group made when the admin enrolls someone) was
-- invisible to its own trainee, and the course was missing from "My courses".
create or replace function private.is_registered_in_group(p_group_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.enrollments e
    where e.group_id = p_group_id and e.user_id = (select auth.uid()) and e.status <> 'cancelled'
  );
$$;

revoke all on function private.is_registered_in_group(uuid) from public, anon;
grant execute on function private.is_registered_in_group(uuid) to authenticated;

create policy "course_groups: trainee reads own" on public.course_groups
  for select to authenticated using (private.is_registered_in_group(id));
