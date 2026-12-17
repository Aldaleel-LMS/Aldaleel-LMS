-- =============================================================================
-- Training files per course (the owner's brief of 2026-12-15)
--
--   * the admin uploads PDF documents and training videos to a course
--   * a trainee downloads them only while they hold course access, i.e. an
--     enrollment that is confirmed or completed (registration done and a payment
--     approved: a partial payment already confirms it, see apply_payment)
--   * access is enforced here, by row level security on the table AND on the
--     private storage bucket, through the same private.has_course_access()
--     that guards lessons. Hiding the buttons in the UI is not what protects them.
--
-- The personalised copy (trainee name, date, course on every PDF page) is made
-- in the trainee's browser at download time; the site is a static export.
--
-- Additive: one table and, where Supabase Storage exists, one private bucket.
-- =============================================================================

create table public.course_files (
  id           uuid primary key default gen_random_uuid(),
  course_id    uuid not null references public.courses (id) on delete cascade,
  kind         text not null check (kind in ('document', 'video')),
  title_ar     text check (title_ar is null or char_length(btrim(title_ar)) between 1 and 200),
  title_en     text check (title_en is null or char_length(btrim(title_en)) between 1 and 200),
  -- Path inside the private "course-files" bucket: <course id>/<file id>.<ext>.
  storage_path text not null unique,
  file_name    text not null check (char_length(file_name) between 1 and 200),
  mime_type    text not null,
  size_bytes   bigint not null check (size_bytes > 0 and size_bytes <= 52428800),
  sort_order   integer not null default 0,
  created_by   uuid references auth.users (id) on delete set null,
  created_at   timestamptz not null default now(),
  constraint course_files_title_present check (title_ar is not null or title_en is not null),
  constraint course_files_path_shape check (
    storage_path = course_id::text || '/' || id::text || '.' ||
      case mime_type
        when 'application/pdf' then 'pdf'
        when 'video/mp4' then 'mp4'
        when 'video/webm' then 'webm'
        when 'video/quicktime' then 'mov'
      end
  ),
  constraint course_files_kind_mime check (
    (kind = 'document' and mime_type = 'application/pdf')
    or (kind = 'video' and mime_type in ('video/mp4', 'video/webm', 'video/quicktime'))
  )
);

create index course_files_course_idx on public.course_files (course_id, kind, sort_order);

comment on table public.course_files is
  'Training documents (PDF) and videos of a course. Readable only with course access; written by catalog managers.';

alter table public.course_files enable row level security;

create policy "course_files: access read" on public.course_files
  for select to authenticated using ((select private.has_course_access(course_id)));
create policy "course_files: managers insert" on public.course_files
  for insert to authenticated with check ((select private.has_permission('catalog.manage')));
create policy "course_files: managers update" on public.course_files
  for update to authenticated
  using ((select private.has_permission('catalog.manage')))
  with check ((select private.has_permission('catalog.manage')));
create policy "course_files: managers delete" on public.course_files
  for delete to authenticated using ((select private.has_permission('catalog.manage')));

revoke all on public.course_files from anon, authenticated;
grant select, insert, update, delete on public.course_files to authenticated;
grant all on public.course_files to service_role;

-- -----------------------------------------------------------------------------
-- The course a storage object belongs to: the first folder of its name, when it
-- is a uuid; null otherwise (so a malformed name never matches any policy).
-- -----------------------------------------------------------------------------
create or replace function private.course_file_course(p_name text)
returns uuid
language sql
immutable
set search_path = ''
as $$
  select case
    when split_part(p_name, '/', 1) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      then split_part(p_name, '/', 1)::uuid
  end;
$$;

revoke all on function private.course_file_course(text) from public;
grant execute on function private.course_file_course(text) to anon, authenticated, service_role;

-- -----------------------------------------------------------------------------
-- Private bucket: PDF and video only, at most 50 MB each (the owner's limit, which
-- is also the Supabase free-plan ceiling). Skipped where Supabase Storage is
-- absent (the local pgTAP database).
-- -----------------------------------------------------------------------------
do $$
declare
  v_manager text := $q$bucket_id = 'course-files' and (select private.has_permission('catalog.manage'))$q$;
  v_reader  text := $q$bucket_id = 'course-files' and (
      (select private.has_permission('catalog.manage'))
      or (select private.has_course_access(private.course_file_course(name))))$q$;
begin
  if to_regclass('storage.buckets') is null or to_regclass('storage.objects') is null then
    return;
  end if;

  insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('course-files', 'course-files', false, 52428800,
          array['application/pdf', 'video/mp4', 'video/webm', 'video/quicktime'])
  on conflict (id) do update
    set public = excluded.public,
        file_size_limit = excluded.file_size_limit,
        allowed_mime_types = excluded.allowed_mime_types;

  if not exists (select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects'
                 and policyname = 'course-files: managers insert') then
    execute format('create policy "course-files: managers insert" on storage.objects
                    for insert to authenticated with check (%s)', v_manager);
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects'
                 and policyname = 'course-files: managers update') then
    execute format('create policy "course-files: managers update" on storage.objects
                    for update to authenticated using (%s) with check (%s)', v_manager, v_manager);
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects'
                 and policyname = 'course-files: managers delete') then
    execute format('create policy "course-files: managers delete" on storage.objects
                    for delete to authenticated using (%s)', v_manager);
  end if;
  -- Managers and trainees with course access read (download, signed link).
  if not exists (select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects'
                 and policyname = 'course-files: access read') then
    execute format('create policy "course-files: access read" on storage.objects
                    for select to authenticated using (%s)', v_reader);
  end if;
end
$$;
