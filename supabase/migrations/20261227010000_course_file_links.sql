-- A course file can be a link instead of an uploaded file.
alter table public.course_files
  add column url text check (url is null or (url ~ '^https://' and char_length(url) <= 1000)),
  alter column storage_path drop not null,
  alter column file_name drop not null,
  alter column mime_type drop not null,
  alter column size_bytes drop not null,
  add constraint course_files_file_or_link check (
    (url is null and storage_path is not null and file_name is not null
      and mime_type is not null and size_bytes is not null)
    or (url is not null and storage_path is null and file_name is null
      and mime_type is null and size_bytes is null)
  );
