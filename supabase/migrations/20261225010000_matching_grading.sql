-- A matching question is all or nothing: every item matched with its own text, or zero.
-- The choice is sent as the match text, so no id links a choice to its item.

alter table public.exam_responses
  add column matches jsonb check (jsonb_typeof(matches) = 'object');

-- Saves the pairs of a matching question: {"<item id>": "<chosen match text>"}.
create or replace function public.save_exam_matches(
  p_attempt_id uuid, p_question_id uuid, p_matches jsonb, p_flagged boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Same checks as any answer: owner, open attempt, deadline, question in the attempt.
  perform public.save_exam_response(p_attempt_id, p_question_id, '{}', p_flagged);
  if exists (select 1 from jsonb_object_keys(coalesce(p_matches, '{}')) k
             where not exists (select 1 from public.question_answers a
                               where a.question_id = p_question_id and a.id::text = k)) then
    raise exception 'Unknown answer' using errcode = 'P0001', hint = 'invalid';
  end if;
  update public.exam_responses
  set matches = coalesce(p_matches, '{}')
  where attempt_id = p_attempt_id and question_id = p_question_id;
end;
$$;
revoke all on function public.save_exam_matches(uuid, uuid, jsonb, boolean) from public, anon;
grant execute on function public.save_exam_matches(uuid, uuid, jsonb, boolean) to authenticated, service_role;

create or replace function private.grade_attempt(p_attempt_id uuid, p_auto boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_total numeric;
  v_got   numeric;
  v_pass  numeric;
begin
  -- A row for every question, so unanswered ones are recorded as wrong.
  insert into public.exam_responses (attempt_id, question_id, selected_answer_ids, answered_at)
  select aq.attempt_id, aq.question_id, '{}', now()
  from public.exam_attempt_questions aq
  where aq.attempt_id = p_attempt_id
  on conflict (attempt_id, question_id) do nothing;

  update public.exam_responses r
  set is_correct = case
    when (select q.type from public.question_bank q where q.id = r.question_id) in ('matching', 'enhanced_matching')
    then (
      select count(*) > 0
             and bool_and(coalesce((r.matches ->> a.id::text) in (a.match_ar, a.match_en), false))
      from public.question_answers a where a.question_id = r.question_id)
    else (
      select coalesce(array_agg(a.id order by a.id) filter (where a.is_correct), '{}')
             = coalesce((select array_agg(s order by s) from unnest(r.selected_answer_ids) s), '{}')
      from public.question_answers a where a.question_id = r.question_id)
    end
  where r.attempt_id = p_attempt_id;

  select coalesce(sum(aq.weight), 0), coalesce(sum(aq.weight) filter (where r.is_correct), 0)
  into v_total, v_got
  from public.exam_attempt_questions aq
  join public.exam_responses r on r.attempt_id = aq.attempt_id and r.question_id = aq.question_id
  where aq.attempt_id = p_attempt_id;

  select x.pass_score into v_pass
  from public.exam_attempts t join public.exams x on x.id = t.exam_id where t.id = p_attempt_id;

  update public.exam_attempts
  set status = 'submitted',
      submitted_at = case when p_auto then coalesce(deadline_at, now()) else now() end,
      auto_submitted = p_auto,
      score = case when v_total > 0 then round(v_got / v_total * 100, 2) else 0 end,
      passed = case when v_total > 0 then round(v_got / v_total * 100, 2) >= v_pass else false end
  where id = p_attempt_id and status = 'in_progress';
end;
$$;
revoke all on function private.grade_attempt(uuid, boolean) from public;
