-- What the exam screen needs for every question type, and the pictures a trainee may see.

-- The open attempt's questions. No answer keys: matching texts come as a separate, mixed list.
create or replace function public.attempt_paper(p_attempt_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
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
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', aq.question_id,
      'type', q.type,
      'stem_ar', q.stem_ar, 'stem_en', q.stem_en,
      'scenario_ar', c.scenario_ar, 'scenario_en', c.scenario_en,
      'image_path', q.image_path,
      'choose', (select count(*) from public.question_answers a
                 where a.question_id = aq.question_id and a.is_correct),
      'answers', (select jsonb_agg(jsonb_build_object(
                    'id', a.id, 'label_ar', a.label_ar, 'label_en', a.label_en, 'area', a.area)
                    order by case when q.type in ('matching', 'enhanced_matching')
                                  then md5(a.id::text || p_attempt_id::text) end,
                             array_position(aq.answer_order, a.id))
                  from public.question_answers a where a.question_id = aq.question_id),
      'targets', case when q.type in ('matching', 'enhanced_matching') then (
                   select jsonb_agg(jsonb_build_object('ar', m.match_ar, 'en', m.match_en)
                                    order by md5(coalesce(m.match_ar, '') || coalesce(m.match_en, '') || p_attempt_id::text))
                   from (select distinct a.match_ar, a.match_en from public.question_answers a
                         where a.question_id = aq.question_id) m) end,
      'selected', to_jsonb(coalesce(r.selected_answer_ids, '{}')),
      'matches', coalesce(r.matches, '{}'),
      'flagged', coalesce(r.flagged, false)
    ) order by aq.position)
    from public.exam_attempt_questions aq
    join public.question_bank q on q.id = aq.question_id
    left join public.question_cases c on c.id = q.case_id
    left join public.exam_responses r on r.attempt_id = aq.attempt_id and r.question_id = aq.question_id
    where aq.attempt_id = p_attempt_id), '[]');
end;
$$;

-- After submitting, when the exam allows review: the choices, the key and the explanations.
create or replace function public.attempt_result(p_attempt_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  perform private.close_expired_attempts(v_uid);
  if not exists (
    select 1 from public.exam_attempts t join public.exams x on x.id = t.exam_id
    where t.id = p_attempt_id and t.status = 'submitted'
      and ((t.user_id = v_uid and x.allow_review) or private.has_permission('exams.manage'))) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', aq.question_id,
      'type', q.type,
      'stem_ar', q.stem_ar, 'stem_en', q.stem_en,
      'scenario_ar', c.scenario_ar, 'scenario_en', c.scenario_en,
      'image_path', q.image_path,
      'explanation_ar', q.explanation_ar, 'explanation_en', q.explanation_en,
      'explanation_image_path', q.explanation_image_path,
      'answers', (select jsonb_agg(jsonb_build_object(
                    'id', a.id, 'label_ar', a.label_ar, 'label_en', a.label_en, 'area', a.area,
                    'match_ar', a.match_ar, 'match_en', a.match_en, 'is_correct', a.is_correct)
                    order by array_position(aq.answer_order, a.id))
                  from public.question_answers a where a.question_id = aq.question_id),
      'selected', to_jsonb(coalesce(r.selected_answer_ids, '{}')),
      'matches', coalesce(r.matches, '{}'),
      'is_correct', coalesce(r.is_correct, false)
    ) order by aq.position)
    from public.exam_attempt_questions aq
    join public.question_bank q on q.id = aq.question_id
    left join public.question_cases c on c.id = q.case_id
    left join public.exam_responses r on r.attempt_id = aq.attempt_id and r.question_id = aq.question_id
    where aq.attempt_id = p_attempt_id), '[]');
end;
$$;

-- A trainee sees a question's picture only inside their own attempt, and the
-- explanation's picture only once that attempt is submitted and may be reviewed.
create or replace function private.can_see_question_image(p_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.exam_attempts t
    join public.exams x on x.id = t.exam_id
    join public.exam_attempt_questions aq on aq.attempt_id = t.id
    join public.question_bank q on q.id = aq.question_id
    where t.user_id = (select auth.uid())
      and (q.image_path = p_name
           or (q.explanation_image_path = p_name and t.status = 'submitted' and x.allow_review)));
$$;

revoke all on function public.attempt_paper(uuid), public.attempt_result(uuid),
                       private.can_see_question_image(text) from public, anon;
grant execute on function public.attempt_paper(uuid), public.attempt_result(uuid),
                          private.can_see_question_image(text) to authenticated, service_role;

do $$
begin
  if to_regclass('storage.objects') is null then
    return;
  end if;
  execute $p$create policy "question-images: trainee reads own exam" on storage.objects
    for select to authenticated
    using (bucket_id = 'question-images' and (select private.can_see_question_image(name)))$p$;
end
$$;

-- Exam managers see every published exam, so they can try it as a trainee would.
create or replace function public.my_exams()
returns table (
  exam_id uuid, course_id uuid, title_ar text, title_en text, type text,
  duration_min integer, question_count integer, pass_score numeric, max_attempts integer,
  opens_at timestamptz, closes_at timestamptz,
  attempts_used integer, best_score numeric, passed boolean, open_attempt uuid, last_attempt uuid
)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  perform private.close_expired_attempts(v_uid);
  return query
  select x.id, x.course_id, x.title_ar, x.title_en, x.type, x.duration_min,
         coalesce(x.question_count, (select count(*)::int from public.exam_questions eq where eq.exam_id = x.id)),
         x.pass_score, x.max_attempts, x.opens_at, x.closes_at,
         (select count(*)::int from public.exam_attempts t where t.exam_id = x.id and t.user_id = v_uid),
         (select max(t.score) from public.exam_attempts t where t.exam_id = x.id and t.user_id = v_uid),
         coalesce((select bool_or(t.passed) from public.exam_attempts t where t.exam_id = x.id and t.user_id = v_uid), false),
         (select t.id from public.exam_attempts t
          where t.exam_id = x.id and t.user_id = v_uid and t.status = 'in_progress'),
         (select t.id from public.exam_attempts t
          where t.exam_id = x.id and t.user_id = v_uid and t.status = 'submitted'
          order by t.attempt_no desc limit 1)
  from public.exams x
  where x.status = 'published' and (private.has_permission('exams.manage') or exists (
    select 1 from public.enrollments e join public.course_groups g on g.id = e.group_id
    where e.user_id = v_uid and e.status in ('confirmed', 'completed')
      and g.course_id = x.course_id and (x.group_id is null or g.id = x.group_id)))
  order by x.closes_at nulls last, x.created_at;
end;
$$;
