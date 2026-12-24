-- =============================================================================
-- Question types of the PMP Examination Content Outline (2026), and pictures on
-- questions and explanations. Additive: new columns, one table, one bucket.
-- Existing questions become "single" (one correct answer), which they already are.
--
-- single, multiple ....... choices (one / more than one correct)
-- case ................... a question in a series that shares a scenario
-- graphic ................ choices about a picture
-- pulldown ............... one correct choice picked from a drop-down list
-- matching ............... pairs: label with match
-- enhanced_matching ...... pairs placed on a picture
-- point_click ............ areas on a picture (percent: x, y, width, height)
-- =============================================================================

create table public.question_cases (
  id           uuid primary key default gen_random_uuid(),
  title        text not null check (char_length(title) between 1 and 200),
  scenario_ar  text check (char_length(scenario_ar) <= 5000),
  scenario_en  text check (char_length(scenario_en) <= 5000),
  created_by   uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at   timestamptz not null default now(),
  check (coalesce(scenario_ar, scenario_en) is not null)
);
create index question_cases_created_by_idx on public.question_cases (created_by);
alter table public.question_cases enable row level security;
create policy "question_cases: managers" on public.question_cases for all to authenticated
  using ((select private.has_permission('exams.manage')))
  with check ((select private.has_permission('exams.manage')));
revoke all on public.question_cases from anon, authenticated;
grant select, insert, update, delete on public.question_cases to authenticated;

alter table public.question_bank
  add column type text not null default 'single'
    check (type in ('single', 'multiple', 'case', 'graphic', 'pulldown', 'matching', 'enhanced_matching', 'point_click')),
  add column case_id uuid references public.question_cases (id) on delete restrict,
  add column image_path text check (image_path ~ '^[0-9a-f-]{36}\.(png|jpg|webp)$'),
  add column explanation_image_path text check (explanation_image_path ~ '^[0-9a-f-]{36}\.(png|jpg|webp)$');
create index question_bank_case_id_idx on public.question_bank (case_id);

alter table public.question_answers
  add column match_ar text check (char_length(match_ar) <= 1000),
  add column match_en text check (char_length(match_en) <= 1000),
  add column area numeric[] check (array_length(area, 1) = 4 and 0 <= all (area) and 100 >= all (area));

-- Approval now checks what each type needs.
create or replace function private.check_question_status()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_total int;
  v_correct int;
  v_matched int;
  v_areas int;
  v_ok boolean;
begin
  -- Authorship and approval stamps are set here, never by the client.
  if tg_op = 'INSERT' then
    new.created_by := coalesce((select auth.uid()), new.created_by);
    new.approved_by := null;
    new.approved_at := null;
  else
    new.created_by := old.created_by;
    new.approved_by := old.approved_by;
    new.approved_at := old.approved_at;
    if old.status in ('approved', 'archived') and new.status not in ('approved', 'archived') then
      raise exception 'An approved question can only be archived' using errcode = 'P0001', hint = 'question_locked';
    end if;
  end if;
  if new.status in ('approved', 'archived') and not private.has_permission('exams.manage') then
    raise exception 'Only exam managers can approve or archive questions' using errcode = '42501';
  end if;
  if new.status = 'approved' and (tg_op = 'INSERT' or old.status is distinct from 'approved') then
    select count(*),
           count(*) filter (where is_correct),
           count(*) filter (where coalesce(match_ar, match_en) is not null),
           count(*) filter (where area is not null)
      into v_total, v_correct, v_matched, v_areas
    from public.question_answers where question_id = new.id;
    v_ok := case new.type
      when 'matching' then v_total between 2 and 10 and v_matched = v_total
      when 'enhanced_matching' then v_total between 2 and 10 and v_matched = v_total and new.image_path is not null
      when 'point_click' then v_total between 1 and 10 and v_areas = v_total and v_correct >= 1 and new.image_path is not null
      when 'single' then v_total between 2 and 6 and v_correct = 1
      when 'pulldown' then v_total between 2 and 6 and v_correct = 1
      when 'multiple' then v_total between 2 and 6 and v_correct >= 2
      when 'graphic' then v_total between 2 and 6 and v_correct >= 1 and new.image_path is not null
      when 'case' then v_total between 2 and 6 and v_correct >= 1 and new.case_id is not null
    end;
    if not v_ok then
      raise exception 'The question is not complete for its type' using errcode = 'P0001', hint = 'question_incomplete';
    end if;
    new.approved_by := (select auth.uid());
    new.approved_at := now();
  end if;
  return new;
end;
$$;

-- What an approved question asks cannot change; missing translations and the explanation still can.
create or replace function private.lock_approved_question()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.status = 'approved' and new.status = 'approved'
     and ((coalesce(trim(old.stem_ar), '') <> '' and new.stem_ar is distinct from old.stem_ar)
       or (coalesce(trim(old.stem_en), '') <> '' and new.stem_en is distinct from old.stem_en)
       or (new.type, new.case_id, new.image_path) is distinct from (old.type, old.case_id, old.image_path)) then
    raise exception 'An approved question cannot be edited' using errcode = 'P0001', hint = 'question_locked';
  end if;
  return new;
end;
$$;

create or replace function private.guard_question_answers()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_qid uuid := coalesce(new.question_id, old.question_id);
  v_status text;
  v_type text;
begin
  select status, type into v_status, v_type from public.question_bank where id = v_qid;
  if v_status = 'approved' and tg_op = 'UPDATE' then
    if (new.id, new.question_id, new.is_correct, new.sort_order, new.area)
         is not distinct from (old.id, old.question_id, old.is_correct, old.sort_order, old.area)
       and (coalesce(trim(old.label_ar), '') = '' or new.label_ar is not distinct from old.label_ar)
       and (coalesce(trim(old.label_en), '') = '' or new.label_en is not distinct from old.label_en)
       and (coalesce(trim(old.match_ar), '') = '' or new.match_ar is not distinct from old.match_ar)
       and (coalesce(trim(old.match_en), '') = '' or new.match_en is not distinct from old.match_en) then
      return new;
    end if;
  end if;
  if v_status in ('approved', 'archived') then
    raise exception 'Answers of an approved question cannot change' using errcode = 'P0001', hint = 'question_locked';
  end if;
  if tg_op = 'INSERT' and (select count(*) from public.question_answers where question_id = v_qid)
       >= (case when v_type in ('matching', 'enhanced_matching', 'point_click') then 10 else 6 end) then
    raise exception 'Too many answers' using errcode = 'P0001', hint = 'too_many_answers';
  end if;
  return coalesce(new, old);
end;
$$;

-- Question pictures: private (an exam picture must not be public), exam managers only for now.
-- Skipped where Supabase Storage is absent (the local pgTAP database).
do $$
declare
  v_manager text := $q$bucket_id = 'question-images' and (select private.has_permission('exams.manage'))$q$;
begin
  if to_regclass('storage.buckets') is null or to_regclass('storage.objects') is null then
    return;
  end if;
  insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('question-images', 'question-images', false, 2097152, array['image/png', 'image/jpeg', 'image/webp'])
  on conflict (id) do nothing;
  execute format('create policy "question-images: managers insert" on storage.objects
                  for insert to authenticated with check (%s)', v_manager);
  execute format('create policy "question-images: managers read" on storage.objects
                  for select to authenticated using (%s)', v_manager);
  execute format('create policy "question-images: managers delete" on storage.objects
                  for delete to authenticated using (%s)', v_manager);
end
$$;
