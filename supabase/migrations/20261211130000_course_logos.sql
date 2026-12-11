-- Course logos (2026-12-11, owner's ask): every course can carry a logo that the
-- admin uploads in the course form; the site shows it wherever the course
-- appears, and a text badge until one is set.
--
-- logo_path is the object's path inside the public "course-logos" bucket.
alter table public.courses
  add column if not exists logo_path text
    check (logo_path ~ '^[0-9a-f-]{36}/[A-Za-z0-9._-]{1,80}$');

comment on column public.courses.logo_path is
  'Path of the course logo in the public course-logos storage bucket (null = text badge).';

-- Public bucket: logos are shown to visitors. Raster images only (no SVG,
-- which can carry script), at most 512 KB each. Only catalog managers write;
-- anyone reads through the public URL. Skipped where Supabase Storage is
-- absent (the local pgTAP database).
do $$
declare
  v_manager text := $q$bucket_id = 'course-logos' and (select private.has_permission('catalog.manage'))$q$;
begin
  if to_regclass('storage.buckets') is null or to_regclass('storage.objects') is null then
    return;
  end if;

  insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('course-logos', 'course-logos', true, 524288, array['image/png', 'image/jpeg', 'image/webp'])
  on conflict (id) do update
    set public = excluded.public,
        file_size_limit = excluded.file_size_limit,
        allowed_mime_types = excluded.allowed_mime_types;

  if not exists (select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects'
                 and policyname = 'course-logos: managers insert') then
    execute format('create policy "course-logos: managers insert" on storage.objects
                    for insert to authenticated with check (%s)', v_manager);
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects'
                 and policyname = 'course-logos: managers update') then
    execute format('create policy "course-logos: managers update" on storage.objects
                    for update to authenticated using (%s) with check (%s)', v_manager, v_manager);
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects'
                 and policyname = 'course-logos: managers delete') then
    execute format('create policy "course-logos: managers delete" on storage.objects
                    for delete to authenticated using (%s)', v_manager);
  end if;
  -- Upload and removal read the object first.
  if not exists (select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects'
                 and policyname = 'course-logos: managers read') then
    execute format('create policy "course-logos: managers read" on storage.objects
                    for select to authenticated using (%s)', v_manager);
  end if;
end
$$;
