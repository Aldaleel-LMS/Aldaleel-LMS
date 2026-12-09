-- Trainer phone and email, for the admin team only.
-- Published trainer_profiles rows are readable by anyone, so the contact details live in
-- their own table that only admins can read or change. Additive only.

create table public.trainer_contacts (
  trainer_id  uuid primary key references public.trainer_profiles (id) on delete cascade,
  phone       text check (phone ~ '^\+?[0-9 ]{7,20}$'),
  email       text check (char_length(email) <= 254 and email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create trigger trainer_contacts_updated_at before update on public.trainer_contacts
  for each row execute function private.set_updated_at();
create trigger trainer_contacts_audit after insert or update or delete on public.trainer_contacts
  for each row execute function private.audit_row('trainer_id');

alter table public.trainer_contacts enable row level security;
create policy "trainer_contacts: admin manages" on public.trainer_contacts
  for all to authenticated
  using ((select private.has_role('admin')))
  with check ((select private.has_role('admin')));

revoke all on public.trainer_contacts from anon, authenticated;
grant select, insert, update, delete on public.trainer_contacts to authenticated;
