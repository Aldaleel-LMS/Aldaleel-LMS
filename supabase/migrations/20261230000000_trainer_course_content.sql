-- A trainer manages the content of the courses they present (owner's decision):
-- videos, files, question bank and exams. A course is theirs when they teach one of its groups.
-- Courses themselves, prices, groups, trainees and certificates stay with the administration.

create or replace function private.presents_course(p_course_id uuid)
returns boolean language sql stable security definer set search_path to '' as $$
  select private.has_permission('groups.teach') and exists (
    select 1 from public.group_trainers t join public.course_groups g on g.id = t.group_id
    where g.course_id = p_course_id and t.trainer_id = (select auth.uid()));
$$;

create or replace function private.is_presenter()
returns boolean language sql stable security definer set search_path to '' as $$
  select private.has_permission('groups.teach')
    and exists (select 1 from public.group_trainers t where t.trainer_id = (select auth.uid()));
$$;

revoke all on function private.presents_course(uuid), private.is_presenter() from public;
grant execute on function private.presents_course(uuid), private.is_presenter() to authenticated, anon;

create policy "courses: presenter reads" on public.courses for select to authenticated
  using (private.presents_course(id));

create policy "modules: presenter manages" on public.course_modules for all to authenticated
  using (private.presents_course(course_id)) with check (private.presents_course(course_id));

create policy "lessons: presenter manages" on public.lessons for all to authenticated
  using (private.presents_course(private.module_course(module_id)))
  with check (private.presents_course(private.module_course(module_id)));

-- This one is restrictive: a hidden lesson stays visible to whoever manages the course.
alter policy "lessons: hidden only for managers" on public.lessons
  using ((not is_hidden) or (select private.has_permission('catalog.manage'))
         or private.presents_course(private.module_course(module_id)));

create policy "lesson_resources: presenter manages" on public.lesson_resources for all to authenticated
  using (private.presents_course(private.lesson_course(lesson_id)))
  with check (private.presents_course(private.lesson_course(lesson_id)));

create policy "course_files: presenter manages" on public.course_files for all to authenticated
  using (private.presents_course(course_id)) with check (private.presents_course(course_id));

create policy "course-files: presenter manages" on storage.objects for all to authenticated
  using (bucket_id = 'course-files' and private.presents_course(private.course_file_course(name)))
  with check (bucket_id = 'course-files' and private.presents_course(private.course_file_course(name)));

create policy "question_bank: presenter manages" on public.question_bank for all to authenticated
  using (private.presents_course(course_id)) with check (private.presents_course(course_id));

-- Answers follow this function.
create or replace function private.can_edit_question(p_question_id uuid)
returns boolean language sql stable security definer set search_path to '' as $$
  select private.has_permission('exams.manage') or exists (
    select 1 from public.question_bank q
    where q.id = p_question_id and (
      private.presents_course(q.course_id)
      or (q.created_by = (select auth.uid()) and q.status in ('draft', 'review')
          and private.has_permission('questions.propose'))));
$$;

-- A presenter also approves and archives the questions of their course.
do $$
declare v_def text;
begin
  select pg_get_functiondef('private.check_question_status'::regproc) into v_def;
  if position($q$and not private.has_permission('exams.manage') then$q$ in v_def) = 0 then
    raise exception 'check_question_status has changed';
  end if;
  execute replace(v_def, $q$and not private.has_permission('exams.manage') then$q$,
    $q$and not (private.has_permission('exams.manage') or private.presents_course(new.course_id)) then$q$);
end $$;

-- Case scenarios have no course of their own.
alter table public.question_cases alter column created_by set default auth.uid();
create policy "question_cases: presenter adds" on public.question_cases for insert to authenticated
  with check (private.is_presenter() and created_by = (select auth.uid()));
create policy "question_cases: presenter reads" on public.question_cases for select to authenticated
  using (private.is_presenter() and (created_by = (select auth.uid()) or exists (
    select 1 from public.question_bank q where q.case_id = question_cases.id and private.presents_course(q.course_id))));
create policy "question_cases: presenter edits own" on public.question_cases for update to authenticated
  using (private.is_presenter() and created_by = (select auth.uid()))
  with check (private.is_presenter() and created_by = (select auth.uid()));

create policy "question-images: presenter adds" on storage.objects for insert to authenticated
  with check (bucket_id = 'question-images' and private.is_presenter());
create policy "question-images: presenter reads" on storage.objects for select to authenticated
  using (bucket_id = 'question-images' and private.is_presenter() and (owner_id = (select auth.uid())::text or exists (
    select 1 from public.question_bank q
    where (q.image_path = storage.objects.name or q.explanation_image_path = storage.objects.name)
      and private.presents_course(q.course_id))));
create policy "question-images: presenter removes own" on storage.objects for delete to authenticated
  using (bucket_id = 'question-images' and private.is_presenter() and owner_id = (select auth.uid())::text);

create policy "exams: presenter manages" on public.exams for all to authenticated
  using (private.presents_course(course_id)) with check (private.presents_course(course_id));

create policy "exam_questions: presenter manages" on public.exam_questions for all to authenticated
  using (exists (select 1 from public.exams x where x.id = exam_id and private.presents_course(x.course_id)))
  with check (exists (select 1 from public.exams x where x.id = exam_id and private.presents_course(x.course_id)));
