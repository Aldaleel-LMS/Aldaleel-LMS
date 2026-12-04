-- =============================================================================
-- 0007 · Exams: question bank, exams, attempts and server-side grading (phase 5)
--
-- Rules:
--   * Answer keys (question_answers.is_correct) are readable by exam managers only.
--     Trainees get questions through attempt_questions(), which never returns them.
--   * Every trainee write goes through a SECURITY DEFINER function that checks the
--     caller; trainees have no direct insert/update on attempts or responses.
--   * The deadline is set and enforced by the database. An attempt past its
--     deadline is graded on the next call that touches it (auto-submit).
--   * Questions are entered by staff (or proposed by trainers as drafts) and only
--     approved questions can be put in an exam. Nothing is seeded.
-- =============================================================================

insert into public.permissions (code, module, description_ar, description_en) values
  ('questions.propose', 'assessment', 'اقتراح أسئلة (مسودة)', 'Propose questions (as drafts)');
insert into public.role_permissions (role_code, permission_code) values
  ('trainer', 'questions.propose'),
  ('admin',   'questions.propose');

-- -----------------------------------------------------------------------------
-- Question bank
-- -----------------------------------------------------------------------------
create table public.question_bank (
  id                  uuid primary key default gen_random_uuid(),
  certification_code  text references public.professional_certifications (code) on update cascade,
  domain              text check (char_length(domain) <= 120),
  topic               text check (char_length(topic) <= 200),
  difficulty          text check (difficulty in ('easy', 'medium', 'hard')),
  stem_ar             text check (char_length(stem_ar) <= 5000),
  stem_en             text check (char_length(stem_en) <= 5000),
  explanation_ar      text check (char_length(explanation_ar) <= 5000),
  explanation_en      text check (char_length(explanation_en) <= 5000),
  author_note         text check (char_length(author_note) <= 2000),
  source              text check (char_length(source) <= 500),
  status              text not null default 'draft' check (status in ('draft', 'review', 'approved', 'archived')),
  created_by          uuid references public.profiles (id) on delete set null default auth.uid(),
  approved_by         uuid references public.profiles (id) on delete set null,
  approved_at         timestamptz,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  check (coalesce(stem_ar, stem_en) is not null)
);
create index question_bank_filter_idx on public.question_bank (certification_code, status, domain);
create index question_bank_created_by_idx on public.question_bank (created_by);
create index question_bank_approved_by_idx on public.question_bank (approved_by);

create table public.question_answers (
  id           uuid primary key default gen_random_uuid(),
  question_id  uuid not null references public.question_bank (id) on delete cascade,
  label_ar     text check (char_length(label_ar) <= 1000),
  label_en     text check (char_length(label_en) <= 1000),
  is_correct   boolean not null default false,
  sort_order   integer not null default 0,
  created_at   timestamptz not null default now(),
  check (coalesce(label_ar, label_en) is not null)
);
create index question_answers_question_idx on public.question_answers (question_id);

-- -----------------------------------------------------------------------------
-- Exams
-- -----------------------------------------------------------------------------
create table public.exams (
  id                 uuid primary key default gen_random_uuid(),
  course_id          uuid not null references public.courses (id) on delete cascade,
  group_id           uuid references public.course_groups (id) on delete cascade,
  title_ar           text not null check (char_length(title_ar) between 1 and 200),
  title_en           text not null check (char_length(title_en) between 1 and 200),
  instructions_ar    text check (char_length(instructions_ar) <= 5000),
  instructions_en    text check (char_length(instructions_en) <= 5000),
  type               text not null default 'practice' check (type in ('practice', 'quiz', 'final', 'mock')),
  question_count     integer check (question_count between 1 and 500),
  duration_min       integer check (duration_min between 1 and 600),
  pass_score         numeric(5, 2) not null default 70 check (pass_score between 0 and 100),
  max_attempts       integer check (max_attempts between 1 and 100),
  shuffle_questions  boolean not null default true,
  shuffle_answers    boolean not null default true,
  allow_review       boolean not null default true,
  opens_at           timestamptz,
  closes_at          timestamptz,
  status             text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  created_by         uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  check (closes_at is null or opens_at is null or closes_at > opens_at)
);
create index exams_course_idx on public.exams (course_id);
create index exams_group_idx on public.exams (group_id);
create index exams_created_by_idx on public.exams (created_by);

create table public.exam_questions (
  exam_id      uuid not null references public.exams (id) on delete cascade,
  question_id  uuid not null references public.question_bank (id) on delete restrict,
  sort_order   integer not null default 0,
  weight       numeric(6, 2) not null default 1 check (weight > 0 and weight <= 100),
  created_at   timestamptz not null default now(),
  primary key (exam_id, question_id)
);
create index exam_questions_question_idx on public.exam_questions (question_id);

create table public.exam_attempts (
  id            uuid primary key default gen_random_uuid(),
  exam_id       uuid not null references public.exams (id) on delete cascade,
  user_id       uuid not null references public.profiles (id) on delete cascade,
  attempt_no    integer not null check (attempt_no >= 1),
  started_at    timestamptz not null default now(),
  deadline_at   timestamptz,
  submitted_at  timestamptz,
  auto_submitted boolean not null default false,
  score         numeric(5, 2),
  passed        boolean,
  status        text not null default 'in_progress' check (status in ('in_progress', 'submitted')),
  unique (exam_id, user_id, attempt_no)
);
create index exam_attempts_user_idx on public.exam_attempts (user_id);
-- One open attempt per trainee and exam.
create unique index exam_attempts_one_open on public.exam_attempts (exam_id, user_id) where status = 'in_progress';

create table public.exam_attempt_questions (
  attempt_id    uuid not null references public.exam_attempts (id) on delete cascade,
  question_id   uuid not null references public.question_bank (id) on delete restrict,
  position      integer not null,
  answer_order  uuid[] not null,
  weight        numeric(6, 2) not null default 1,
  primary key (attempt_id, question_id),
  unique (attempt_id, position)
);
create index exam_attempt_questions_question_idx on public.exam_attempt_questions (question_id);

create table public.exam_responses (
  attempt_id           uuid not null,
  question_id          uuid not null,
  selected_answer_ids  uuid[] not null default '{}',
  flagged              boolean not null default false,
  answered_at          timestamptz not null default now(),
  is_correct           boolean,
  primary key (attempt_id, question_id),
  foreign key (attempt_id, question_id)
    references public.exam_attempt_questions (attempt_id, question_id) on delete cascade
);

-- -----------------------------------------------------------------------------
-- Triggers
-- -----------------------------------------------------------------------------
create trigger question_bank_set_updated_at before update on public.question_bank
  for each row execute function private.set_updated_at();
create trigger exams_set_updated_at before update on public.exams
  for each row execute function private.set_updated_at();

-- Only exam managers approve or archive; approval needs 2 to 6 answers and at least
-- one correct one, and records who approved. Trainers' proposals stay draft/review.
create or replace function private.check_question_status()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_total int;
  v_correct int;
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
    select count(*), count(*) filter (where is_correct) into v_total, v_correct
    from public.question_answers where question_id = new.id;
    if v_total < 2 or v_total > 6 or v_correct < 1 then
      raise exception 'A question needs 2 to 6 answers with at least one correct before approval'
        using errcode = 'P0001', hint = 'question_incomplete';
    end if;
    new.approved_by := (select auth.uid());
    new.approved_at := now();
  end if;
  return new;
end;
$$;
create trigger question_bank_check_status before insert or update on public.question_bank
  for each row execute function private.check_question_status();

-- At most 6 answers; an approved question's answers can't change (archive it and
-- write a new one), so past attempts keep their meaning.
create or replace function private.guard_question_answers()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_qid uuid := coalesce(new.question_id, old.question_id);
  v_status text;
begin
  select status into v_status from public.question_bank where id = v_qid;
  if v_status in ('approved', 'archived') then
    raise exception 'Answers of an approved question cannot change' using errcode = 'P0001', hint = 'question_locked';
  end if;
  if tg_op = 'INSERT' and (select count(*) from public.question_answers where question_id = v_qid) >= 6 then
    raise exception 'A question has at most 6 answers' using errcode = 'P0001', hint = 'too_many_answers';
  end if;
  return coalesce(new, old);
end;
$$;
create trigger question_answers_guard before insert or update or delete on public.question_answers
  for each row execute function private.guard_question_answers();

-- An approved question's text can't change either (only its status).
create or replace function private.lock_approved_question()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.status = 'approved' and new.status = 'approved'
     and (new.stem_ar, new.stem_en, new.explanation_ar, new.explanation_en)
         is distinct from (old.stem_ar, old.stem_en, old.explanation_ar, old.explanation_en) then
    raise exception 'An approved question cannot be edited' using errcode = 'P0001', hint = 'question_locked';
  end if;
  return new;
end;
$$;
create trigger question_bank_lock before update on public.question_bank
  for each row execute function private.lock_approved_question();

-- Only approved questions go into an exam.
create or replace function private.check_exam_question()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.question_bank where id = new.question_id and status = 'approved') then
    raise exception 'Only approved questions can be added to an exam'
      using errcode = 'P0001', hint = 'question_not_approved';
  end if;
  return new;
end;
$$;
create trigger exam_questions_check before insert or update on public.exam_questions
  for each row execute function private.check_exam_question();

-- An exam's group must belong to the exam's course.
create or replace function private.check_exam_group()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' then
    new.created_by := old.created_by;
  end if;
  if new.group_id is not null and not exists (
    select 1 from public.course_groups where id = new.group_id and course_id = new.course_id) then
    raise exception 'The group does not belong to this course' using errcode = 'P0001', hint = 'invalid';
  end if;
  return new;
end;
$$;
create trigger exams_check_group before insert or update on public.exams
  for each row execute function private.check_exam_group();

create trigger question_bank_audit after insert or update or delete on public.question_bank
  for each row execute function private.audit_row('id');
create trigger question_answers_audit after insert or update or delete on public.question_answers
  for each row execute function private.audit_row('id');
create trigger exams_audit after insert or update or delete on public.exams
  for each row execute function private.audit_row('id');

-- -----------------------------------------------------------------------------
-- Access helpers
-- -----------------------------------------------------------------------------
-- A trainee may take an exam when it is published and they have a confirmed or
-- completed registration in its group (or, without a group, in any group of the
-- course). Exam managers may take any exam to preview it.
create or replace function private.can_take_exam(p_exam_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (select auth.uid()) is not null and (
    private.has_permission('exams.manage')
    or exists (
      select 1 from public.exams x
      where x.id = p_exam_id and x.status = 'published'
        and private.has_permission('exams.take')
        and exists (
          select 1 from public.enrollments e join public.course_groups g on g.id = e.group_id
          where e.user_id = (select auth.uid()) and e.status in ('confirmed', 'completed')
            and g.course_id = x.course_id and (x.group_id is null or g.id = x.group_id)
        )
    )
  );
$$;

-- Trainers of the exam's group (or of any group of its course) see results.
create or replace function private.teaches_exam(p_exam_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.exams x
    join public.course_groups g on g.course_id = x.course_id and (x.group_id is null or g.id = x.group_id)
    join public.group_trainers t on t.group_id = g.id
    where x.id = p_exam_id and t.trainer_id = (select auth.uid())
  );
$$;

create or replace function private.attempt_exam(p_attempt_id uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select exam_id from public.exam_attempts where id = p_attempt_id;
$$;

revoke all on function private.can_take_exam(uuid), private.teaches_exam(uuid),
                       private.attempt_exam(uuid) from public;
grant execute on function private.can_take_exam(uuid), private.teaches_exam(uuid),
                          private.attempt_exam(uuid) to authenticated, service_role;

-- -----------------------------------------------------------------------------
-- Row Level Security
-- -----------------------------------------------------------------------------
alter table public.question_bank          enable row level security;
alter table public.question_answers       enable row level security;
alter table public.exams                  enable row level security;
alter table public.exam_questions         enable row level security;
alter table public.exam_attempts          enable row level security;
alter table public.exam_attempt_questions enable row level security;
alter table public.exam_responses         enable row level security;

-- Question bank: managers do everything; trainers see and edit their own proposals
-- while they are draft or in review.
create policy "question_bank: read" on public.question_bank
  for select to authenticated
  using ((select private.has_permission('exams.manage'))
         or (created_by = (select auth.uid()) and (select private.has_permission('questions.propose'))));
create policy "question_bank: insert" on public.question_bank
  for insert to authenticated
  with check ((select private.has_permission('exams.manage'))
              or (created_by = (select auth.uid()) and status in ('draft', 'review')
                  and (select private.has_permission('questions.propose'))));
create policy "question_bank: update" on public.question_bank
  for update to authenticated
  using ((select private.has_permission('exams.manage'))
         or (created_by = (select auth.uid()) and status in ('draft', 'review')
             and (select private.has_permission('questions.propose'))))
  with check ((select private.has_permission('exams.manage'))
              or (created_by = (select auth.uid()) and status in ('draft', 'review')));
create policy "question_bank: delete" on public.question_bank
  for delete to authenticated
  using ((select private.has_permission('exams.manage'))
         or (created_by = (select auth.uid()) and status = 'draft'));

create or replace function private.can_edit_question(p_question_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.has_permission('exams.manage') or exists (
    select 1 from public.question_bank q
    where q.id = p_question_id and q.created_by = (select auth.uid())
      and q.status in ('draft', 'review') and private.has_permission('questions.propose'));
$$;
revoke all on function private.can_edit_question(uuid) from public;
grant execute on function private.can_edit_question(uuid) to authenticated, service_role;

create policy "question_answers: read" on public.question_answers
  for select to authenticated using (private.can_edit_question(question_id)
                                     or (select private.has_permission('exams.manage')));
create policy "question_answers: insert" on public.question_answers
  for insert to authenticated with check (private.can_edit_question(question_id));
create policy "question_answers: update" on public.question_answers
  for update to authenticated
  using (private.can_edit_question(question_id)) with check (private.can_edit_question(question_id));
create policy "question_answers: delete" on public.question_answers
  for delete to authenticated using (private.can_edit_question(question_id));

-- Exams: managers manage; trainees see the published exams they may take; trainers
-- see their groups' exams.
create policy "exams: read" on public.exams
  for select to authenticated
  using ((select private.has_permission('exams.manage'))
         or (status = 'published' and private.can_take_exam(id))
         or (status <> 'draft' and private.teaches_exam(id)));
create policy "exams: managers insert" on public.exams
  for insert to authenticated with check ((select private.has_permission('exams.manage')));
create policy "exams: managers update" on public.exams
  for update to authenticated
  using ((select private.has_permission('exams.manage')))
  with check ((select private.has_permission('exams.manage')));
create policy "exams: managers delete" on public.exams
  for delete to authenticated using ((select private.has_permission('exams.manage')));

-- Which questions are in an exam: managers only (trainees see their own attempt's
-- snapshot through attempt_questions()).
create policy "exam_questions: managers read" on public.exam_questions
  for select to authenticated using ((select private.has_permission('exams.manage')));
create policy "exam_questions: managers insert" on public.exam_questions
  for insert to authenticated with check ((select private.has_permission('exams.manage')));
create policy "exam_questions: managers update" on public.exam_questions
  for update to authenticated
  using ((select private.has_permission('exams.manage')))
  with check ((select private.has_permission('exams.manage')));
create policy "exam_questions: managers delete" on public.exam_questions
  for delete to authenticated using ((select private.has_permission('exams.manage')));

-- Attempts: the trainee reads their own (score and pass, never answer keys);
-- trainers read their groups'; managers read all. Writes happen only in functions.
create policy "exam_attempts: read" on public.exam_attempts
  for select to authenticated
  using (user_id = (select auth.uid())
         or (select private.has_permission('exams.manage'))
         or private.teaches_exam(exam_id));

-- The per-question snapshot and responses: staff and trainers only. Trainees use
-- attempt_questions() and attempt_review().
create policy "exam_attempt_questions: staff read" on public.exam_attempt_questions
  for select to authenticated
  using ((select private.has_permission('exams.manage')) or private.teaches_exam(private.attempt_exam(attempt_id)));
create policy "exam_responses: staff read" on public.exam_responses
  for select to authenticated
  using ((select private.has_permission('exams.manage')) or private.teaches_exam(private.attempt_exam(attempt_id)));

revoke all on public.question_bank, public.question_answers, public.exams, public.exam_questions,
              public.exam_attempts, public.exam_attempt_questions, public.exam_responses
  from anon, authenticated;
grant select, insert, update, delete on public.question_bank, public.question_answers, public.exams,
                                        public.exam_questions to authenticated;
grant select on public.exam_attempts, public.exam_attempt_questions, public.exam_responses to authenticated;

-- -----------------------------------------------------------------------------
-- Grading (internal)
-- -----------------------------------------------------------------------------
-- A question is right when the chosen answers are exactly its correct answers.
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
  set is_correct = (
    select coalesce(array_agg(a.id order by a.id) filter (where a.is_correct), '{}')
           = coalesce((select array_agg(s order by s) from unnest(r.selected_answer_ids) s), '{}')
    from public.question_answers a where a.question_id = r.question_id)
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

-- Grades the caller's attempts that ran past their deadline.
create or replace function private.close_expired_attempts(p_user uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  r record;
begin
  for r in select id from public.exam_attempts
           where user_id = p_user and status = 'in_progress'
             and deadline_at is not null and deadline_at < now()
           for update skip locked
  loop
    perform private.grade_attempt(r.id, true);
  end loop;
end;
$$;
revoke all on function private.close_expired_attempts(uuid) from public;

-- -----------------------------------------------------------------------------
-- Trainee functions
-- -----------------------------------------------------------------------------
-- Starts an attempt, or returns the open one. Questions are drawn and frozen now.
create or replace function public.start_exam_attempt(p_exam_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid   uuid := (select auth.uid());
  v_exam  public.exams%rowtype;
  v_open  uuid;
  v_used  int;
  v_id    uuid;
  v_deadline timestamptz;
begin
  if v_uid is null or not private.can_take_exam(p_exam_id) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  perform private.close_expired_attempts(v_uid);

  select * into v_exam from public.exams where id = p_exam_id for update;
  select id into v_open from public.exam_attempts
  where exam_id = p_exam_id and user_id = v_uid and status = 'in_progress';
  if v_open is not null then
    return v_open;
  end if;

  if v_exam.opens_at is not null and now() < v_exam.opens_at
     or v_exam.closes_at is not null and now() >= v_exam.closes_at then
    raise exception 'This exam is not open' using errcode = 'P0001', hint = 'exam_closed';
  end if;
  select count(*) into v_used from public.exam_attempts where exam_id = p_exam_id and user_id = v_uid;
  if v_exam.max_attempts is not null and v_used >= v_exam.max_attempts then
    raise exception 'No attempts left' using errcode = 'P0001', hint = 'no_attempts_left';
  end if;
  if not exists (select 1 from public.exam_questions eq join public.question_bank q on q.id = eq.question_id
                 where eq.exam_id = p_exam_id and q.status = 'approved') then
    raise exception 'This exam has no questions yet' using errcode = 'P0001', hint = 'exam_empty';
  end if;

  v_deadline := case when v_exam.duration_min is not null
                     then now() + make_interval(mins => v_exam.duration_min) end;
  if v_exam.closes_at is not null then
    v_deadline := least(coalesce(v_deadline, v_exam.closes_at), v_exam.closes_at);
  end if;

  insert into public.exam_attempts (exam_id, user_id, attempt_no, deadline_at)
  values (p_exam_id, v_uid, v_used + 1, v_deadline)
  returning id into v_id;

  insert into public.exam_attempt_questions (attempt_id, question_id, position, answer_order, weight)
  select v_id, picked.question_id, row_number() over (order by picked.ord),
         (select array_agg(a.id order by case when v_exam.shuffle_answers then random() end, a.sort_order, a.id)
          from public.question_answers a where a.question_id = picked.question_id),
         picked.weight
  from (
    select eq.question_id, eq.weight,
           case when v_exam.shuffle_questions then random() else eq.sort_order::float8 end as ord
    from public.exam_questions eq
    join public.question_bank q on q.id = eq.question_id and q.status = 'approved'
    where eq.exam_id = p_exam_id
    order by case when v_exam.shuffle_questions then random() end, eq.sort_order, eq.question_id
    limit coalesce(v_exam.question_count, 500)
  ) picked;

  return v_id;
end;
$$;

-- The attempt's questions in order, with answer labels in the frozen order. No keys.
create or replace function public.attempt_questions(p_attempt_id uuid)
returns table (
  pos integer, question_id uuid, stem_ar text, stem_en text,
  answers jsonb, selected uuid[], flagged boolean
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
         coalesce(r.selected_answer_ids, '{}'), coalesce(r.flagged, false)
  from public.exam_attempt_questions aq
  join public.question_bank q on q.id = aq.question_id
  left join public.exam_responses r on r.attempt_id = aq.attempt_id and r.question_id = aq.question_id
  where aq.attempt_id = p_attempt_id
  order by aq.position;
end;
$$;

-- Saves one answer (and flag). Refused after the deadline, with 15 seconds' grace
-- for the network; a late call closes and grades the attempt instead.
create or replace function public.save_exam_response(
  p_attempt_id uuid, p_question_id uuid, p_selected uuid[], p_flagged boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_att public.exam_attempts%rowtype;
begin
  select * into v_att from public.exam_attempts where id = p_attempt_id and user_id = v_uid for update;
  if not found then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if v_att.status <> 'in_progress' then
    raise exception 'This attempt is closed' using errcode = 'P0001', hint = 'attempt_closed';
  end if;
  if v_att.deadline_at is not null and now() > v_att.deadline_at + interval '15 seconds' then
    perform private.grade_attempt(p_attempt_id, true);
    raise exception 'Time is up' using errcode = 'P0001', hint = 'attempt_closed';
  end if;
  if not exists (select 1 from public.exam_attempt_questions
                 where attempt_id = p_attempt_id and question_id = p_question_id) then
    raise exception 'Not part of this attempt' using errcode = 'P0001', hint = 'invalid';
  end if;
  if exists (select 1 from unnest(coalesce(p_selected, '{}')) s
             where not exists (select 1 from public.question_answers a
                               where a.id = s and a.question_id = p_question_id)) then
    raise exception 'Unknown answer' using errcode = 'P0001', hint = 'invalid';
  end if;

  insert into public.exam_responses (attempt_id, question_id, selected_answer_ids, flagged, answered_at)
  values (p_attempt_id, p_question_id,
          coalesce((select array_agg(distinct s) from unnest(p_selected) s), '{}'),
          coalesce(p_flagged, false), now())
  on conflict (attempt_id, question_id) do update
  set selected_answer_ids = excluded.selected_answer_ids,
      flagged = excluded.flagged,
      answered_at = excluded.answered_at;
end;
$$;

-- Submits and grades. Returns the attempt id (also for an attempt already closed).
create or replace function public.submit_exam_attempt(p_attempt_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_att public.exam_attempts%rowtype;
begin
  select * into v_att from public.exam_attempts where id = p_attempt_id and user_id = v_uid for update;
  if not found then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if v_att.status = 'in_progress' then
    perform private.grade_attempt(p_attempt_id,
      v_att.deadline_at is not null and now() > v_att.deadline_at + interval '15 seconds');
  end if;
  return p_attempt_id;
end;
$$;

-- After submitting, when the exam allows review: each question with the trainee's
-- choice, the correct answers and the explanation.
create or replace function public.attempt_review(p_attempt_id uuid)
returns table (
  pos integer, question_id uuid, stem_ar text, stem_en text,
  explanation_ar text, explanation_en text, answers jsonb, selected uuid[], is_correct boolean
)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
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
  return query
  select aq.position, aq.question_id, q.stem_ar, q.stem_en, q.explanation_ar, q.explanation_en,
         (select jsonb_agg(jsonb_build_object('id', a.id, 'label_ar', a.label_ar, 'label_en', a.label_en,
                                              'is_correct', a.is_correct)
                           order by array_position(aq.answer_order, a.id))
          from public.question_answers a where a.question_id = aq.question_id),
         coalesce(r.selected_answer_ids, '{}'), coalesce(r.is_correct, false)
  from public.exam_attempt_questions aq
  join public.question_bank q on q.id = aq.question_id
  left join public.exam_responses r on r.attempt_id = aq.attempt_id and r.question_id = aq.question_id
  where aq.attempt_id = p_attempt_id
  order by aq.position;
end;
$$;

-- The caller's exams with their attempt summary. Closes expired attempts first so
-- results are current.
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
  where x.status = 'published' and exists (
    select 1 from public.enrollments e join public.course_groups g on g.id = e.group_id
    where e.user_id = v_uid and e.status in ('confirmed', 'completed')
      and g.course_id = x.course_id and (x.group_id is null or g.id = x.group_id))
  order by x.closes_at nulls last, x.created_at;
end;
$$;

revoke all on function public.start_exam_attempt(uuid), public.attempt_questions(uuid),
                       public.save_exam_response(uuid, uuid, uuid[], boolean),
                       public.submit_exam_attempt(uuid), public.attempt_review(uuid),
                       public.my_exams() from public;
grant execute on function public.start_exam_attempt(uuid), public.attempt_questions(uuid),
                          public.save_exam_response(uuid, uuid, uuid[], boolean),
                          public.submit_exam_attempt(uuid), public.attempt_review(uuid),
                          public.my_exams() to authenticated;
