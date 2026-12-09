-- Each course gets its own question bank: a question can belong to one course.
-- Nullable: questions without a course stay in the shared bank. Deleting a course
-- keeps its questions (they go back to the shared bank).
alter table public.question_bank
  add column course_id uuid references public.courses (id) on delete set null;

create index question_bank_course_id_idx on public.question_bank (course_id);

comment on column public.question_bank.course_id is
  'The course whose question bank holds this question; null = shared bank.';

-- Backfill: a question already used by the exams of exactly one course belongs to it.
-- The status trigger stamps approval fields and needs an exam manager's session, so it
-- is paused for this one-time update (it only sets course_id; nothing else changes).
alter table public.question_bank disable trigger question_bank_check_status;

update public.question_bank q
set course_id = links.course_id
from (
  select eq.question_id, min(e.course_id::text)::uuid as course_id
  from public.exam_questions eq
  join public.exams e on e.id = eq.exam_id
  group by eq.question_id
  having count(distinct e.course_id) = 1
) links
where links.question_id = q.id
  and q.course_id is null;

alter table public.question_bank enable trigger question_bank_check_status;
