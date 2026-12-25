-- A confirmed registration makes its owner a trainee: without the role they see the
-- course's exams but cannot start them.
create or replace function private.grant_student_role()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status in ('confirmed', 'completed') then
    insert into public.user_roles (user_id, role_code) values (new.user_id, 'student')
    on conflict do nothing;
  end if;
  return new;
end;
$$;

revoke all on function private.grant_student_role() from public, anon, authenticated;

create trigger enrollments_grant_student after insert or update of status on public.enrollments
  for each row execute function private.grant_student_role();

insert into public.user_roles (user_id, role_code)
select distinct user_id, 'student' from public.enrollments where status in ('confirmed', 'completed')
on conflict do nothing;
