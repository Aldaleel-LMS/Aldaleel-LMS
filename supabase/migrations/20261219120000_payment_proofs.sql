-- Receipt photo for a reported bank transfer.
-- The trainee attaches a photo or PDF of the transfer receipt when reporting it; staff who
-- review payments open it from the review list. Files live in a private bucket, one folder
-- per enrollment: <enrollment id>/<file id>.<ext>.

alter table public.payments add column if not exists proof_path text;

alter table public.payments drop constraint if exists payments_proof_path_check;
alter table public.payments add constraint payments_proof_path_check
  check (proof_path is null or proof_path like enrollment_id::text || '/%');

-- The enrollment id a proof file belongs to, read from its path (null when the path is malformed).
create or replace function private.payment_proof_enrollment(p_name text)
returns uuid
language sql
immutable
set search_path = ''
as $$
  select case
    when p_name ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[^/]+$'
    then split_part(p_name, '/', 1)::uuid
  end
$$;
revoke all on function private.payment_proof_enrollment(text) from public;
grant execute on function private.payment_proof_enrollment(text) to authenticated;

do $$
declare
  v_owner  text := $q$bucket_id = 'payment-proofs'
      and (select private.owns_enrollment(private.payment_proof_enrollment(name)))$q$;
  v_reader text := $q$bucket_id = 'payment-proofs' and (
      (select private.owns_enrollment(private.payment_proof_enrollment(name)))
      or (select private.has_permission('payments.review'))
      or (select private.has_permission('payments.record'))
      or (select private.has_permission('registrations.manage')))$q$;
begin
  if to_regclass('storage.buckets') is null or to_regclass('storage.objects') is null then
    return;
  end if;

  insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('payment-proofs', 'payment-proofs', false, 5242880,
          array['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
  on conflict (id) do update
    set public = excluded.public,
        file_size_limit = excluded.file_size_limit,
        allowed_mime_types = excluded.allowed_mime_types;

  if not exists (select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects'
                 and policyname = 'payment-proofs: owner insert') then
    execute format('create policy "payment-proofs: owner insert" on storage.objects
                    for insert to authenticated with check (%s)', v_owner);
  end if;
  -- The trainee, and staff who review or record payments, can read.
  if not exists (select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects'
                 and policyname = 'payment-proofs: read') then
    execute format('create policy "payment-proofs: read" on storage.objects
                    for select to authenticated using (%s)', v_reader);
  end if;
end
$$;
