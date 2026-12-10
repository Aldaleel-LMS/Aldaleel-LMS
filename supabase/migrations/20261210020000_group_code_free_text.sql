-- Group codes: the owner asked to drop every format rule (2026-12-10).
-- The code stays required (not null) and unique; any text is allowed.
alter table public.course_groups drop constraint if exists course_groups_code_check;
