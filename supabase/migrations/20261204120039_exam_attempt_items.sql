-- =============================================================================
-- 0008 · Exam player: tell the trainee how many answers to choose
-- A question with several correct answers is marked "choose N" (as in PMI-style
-- exams). Only the number is shared, never which answers are correct.
-- A new function rather than a changed attempt_questions(), so nothing is dropped.
-- =============================================================================
create or replace function public.attempt_items(p_attempt_id uuid)
returns table (
  pos integer, question_id uuid, stem_ar text, stem_en text,
  answers jsonb, choose integer, selected uuid[], flagged boolean
)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_uid uuid := (select auth.uid());
begin
  if not exists (select 1 from public.exam_attempts where id = p_attempt_id and user_id = v_uid) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  perform private.close_expired_attempts(v_uid);
  if not exists (select 1 from public.exam_attempts where id = p_attempt_id and status = 'in_progress') then
    raise exception 'This attempt is closed' using errcode = 'P0001', hint = 'attempt_closed';
  end if;
  return query
  select aq.position, aq.question_id, q.stem_ar, q.stem_en,
         (select jsonb_agg(jsonb_build_object('id', a.id, 'label_ar', a.label_ar, 'label_en', a.label_en)
                           order by array_position(aq.answer_order, a.id))
          from public.question_answers a where a.question_id = aq.question_id),
         (select count(*)::int from public.question_answers a where a.question_id = aq.question_id and a.is_correct),
         coalesce(r.selected_answer_ids, '{}'), coalesce(r.flagged, false)
  from public.exam_attempt_questions aq
  join public.question_bank q on q.id = aq.question_id
  left join public.exam_responses r on r.attempt_id = aq.attempt_id and r.question_id = aq.question_id
  where aq.attempt_id = p_attempt_id
  order by aq.position;
end;
$$;
revoke all on function public.attempt_items(uuid) from public;
grant execute on function public.attempt_items(uuid) to authenticated;
