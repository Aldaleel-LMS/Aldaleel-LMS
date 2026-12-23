-- Reference document, phase 3 (approved by the owner on 2026-12-23): Bloom level on questions, feedback per answer,
-- beginner / advanced learning path with a diagnostic exam, and the trainee's own performance by Bloom level.
-- Additive only: new nullable columns and new functions; nothing is dropped or rewritten.

alter table public.question_bank
  add column if not exists bloom_level text
  check (bloom_level in ('remember', 'understand', 'apply', 'analyze', 'evaluate'));
grant select (bloom_level), insert (bloom_level), update (bloom_level) on public.question_bank to authenticated;

alter table public.question_answers
  add column if not exists feedback_ar text check (char_length(feedback_ar) <= 1000),
  add column if not exists feedback_en text check (char_length(feedback_en) <= 1000);
grant select (feedback_ar, feedback_en), insert (feedback_ar, feedback_en), update (feedback_ar, feedback_en)
  on public.question_answers to authenticated;

alter table public.exams add column if not exists is_diagnostic boolean not null default false;
grant select (is_diagnostic), insert (is_diagnostic), update (is_diagnostic) on public.exams to authenticated;

alter table public.enrollments
  add column if not exists learning_path text not null default 'beginner' check (learning_path in ('beginner', 'advanced')),
  add column if not exists start_unit integer not null default 1 check (start_unit >= 1);

-- The trainee chooses the path of their own registration. Choosing beginner starts from unit 1 again.
create or replace function public.choose_learning_path(p_enrollment uuid, p_path text)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if p_path not in ('beginner', 'advanced') then
    raise exception 'Unknown path' using errcode = 'P0001', hint = 'invalid';
  end if;
  update public.enrollments
     set learning_path = p_path,
         start_unit = case when p_path = 'beginner' then 1 else start_unit end
   where id = p_enrollment and user_id = (select auth.uid()) and status in ('confirmed', 'completed');
  if not found then
    raise exception 'Enrollment not found' using errcode = 'P0002';
  end if;
end;
$$;
revoke all on function public.choose_learning_path(uuid, text) from public, anon;
grant execute on function public.choose_learning_path(uuid, text) to authenticated;

-- A submitted diagnostic exam with 80 percent or more on the advanced path starts the trainee from unit 4.
create or replace function private.apply_diagnostic()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_course uuid;
begin
  if new.submitted_at is null or coalesce(new.score, 0) < 80 then
    return null;
  end if;
  if tg_op = 'UPDATE' then
    if old.submitted_at is not null then
      return null;
    end if;
  end if;
  select course_id into v_course from public.exams where id = new.exam_id and is_diagnostic;
  if v_course is null then
    return null;
  end if;
  update public.enrollments e
     set start_unit = greatest(e.start_unit, 4)
    from public.course_groups g
   where g.id = e.group_id and g.course_id = v_course and e.user_id = new.user_id
     and e.learning_path = 'advanced' and e.status in ('confirmed', 'completed');
  return null;
end;
$$;
create trigger exam_attempts_apply_diagnostic after insert or update on public.exam_attempts
  for each row execute function private.apply_diagnostic();

-- The caller's own results by Bloom level, for one course (nothing of other trainees is visible).
create or replace function public.my_bloom_performance(p_course uuid)
returns table (bloom_level text, answered integer, correct integer)
language sql stable security definer set search_path = ''
as $$
  select q.bloom_level, count(*)::integer, count(*) filter (where r.is_correct)::integer
    from public.exam_responses r
    join public.exam_attempts a on a.id = r.attempt_id and a.user_id = (select auth.uid()) and a.submitted_at is not null
    join public.exams x on x.id = a.exam_id and x.course_id = p_course
    join public.question_bank q on q.id = r.question_id and q.bloom_level is not null
   group by q.bloom_level
$$;
revoke all on function public.my_bloom_performance(uuid) from public, anon;
grant execute on function public.my_bloom_performance(uuid) to authenticated;
