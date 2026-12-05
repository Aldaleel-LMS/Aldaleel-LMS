-- One open pathway-interest request per email and pathway. A repeat is dropped
-- silently, so the form cannot be used to find out who already registered.
create or replace function private.skip_duplicate_interest()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.subject like 'interest: %' and exists (
    select 1 from public.contact_requests c
    where lower(c.email) = lower(new.email)
      and c.subject = new.subject
      and c.status <> 'closed'
  ) then
    return null;
  end if;
  return new;
end;
$$;

revoke all on function private.skip_duplicate_interest() from public, anon, authenticated;

create trigger contact_requests_dedupe before insert on public.contact_requests
  for each row execute function private.skip_duplicate_interest();
