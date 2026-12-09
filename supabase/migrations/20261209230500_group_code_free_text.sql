-- The group code is free text: any letters, digits, dots, spaces or Arabic, as the
-- owner asked. It stays required (not blank) and unique.
alter table public.course_groups drop constraint course_groups_code_check;
alter table public.course_groups
  add constraint course_groups_code_not_blank check (char_length(btrim(code)) >= 1);
