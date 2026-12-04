-- =============================================================================
-- 0009 · Exams: close attempts whose time ran out, even when nobody is looking
-- Until now an expired attempt was graded on the trainee's next request. If the
-- tab was closed or the phone asleep, it stayed "in progress". A job now grades
-- every expired attempt each minute (15 seconds after the deadline, so a last
-- save in flight still counts).
-- =============================================================================
create or replace function private.close_all_expired_attempts()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  r record;
  n integer := 0;
begin
  for r in select id from public.exam_attempts
           where status = 'in_progress'
             and deadline_at is not null and deadline_at < now() - interval '15 seconds'
           for update skip locked
  loop
    perform private.grade_attempt(r.id, true);
    n := n + 1;
  end loop;
  return n;
end;
$$;
revoke all on function private.close_all_expired_attempts() from public;

-- pg_cron is available on Supabase; local test databases may not have it.
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    execute $cmd$select cron.schedule('close-expired-exam-attempts', '* * * * *',
                                      'select private.close_all_expired_attempts()')$cmd$;
  end if;
end;
$$;
