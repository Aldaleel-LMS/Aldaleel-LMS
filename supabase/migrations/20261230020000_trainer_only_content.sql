-- Course content belongs to the course's trainer (owner's decision). The administration reads it,
-- assigns courses to trainers and forms groups. A course is a trainer's when it is assigned to
-- them (courses.trainer_id) or they teach one of its groups.

create or replace function private.presents_course(p_course_id uuid)
returns boolean language sql stable security definer set search_path to '' as $$
  select private.has_permission('groups.teach') and (
    exists (select 1 from public.courses c where c.id = p_course_id and c.trainer_id = (select auth.uid()))
    or exists (
      select 1 from public.group_trainers t join public.course_groups g on g.id = t.group_id
      where g.course_id = p_course_id and t.trainer_id = (select auth.uid())));
$$;

create or replace function private.is_presenter()
returns boolean language sql stable security definer set search_path to '' as $$
  select private.has_permission('groups.teach') and (
    exists (select 1 from public.courses c where c.trainer_id = (select auth.uid()))
    or exists (select 1 from public.group_trainers t where t.trainer_id = (select auth.uid())));
$$;

-- Restrictive rules narrow every other rule, the administration's included.
create policy "course_modules: trainer only adds" on public.course_modules as restrictive for insert to authenticated
  with check (private.presents_course(course_id));
create policy "course_modules: trainer only edits" on public.course_modules as restrictive for update to authenticated
  using (private.presents_course(course_id)) with check (private.presents_course(course_id));
create policy "course_modules: trainer only removes" on public.course_modules as restrictive for delete to authenticated
  using (private.presents_course(course_id));
create policy "lessons: trainer only adds" on public.lessons as restrictive for insert to authenticated
  with check (private.presents_course(private.module_course(module_id)));
create policy "lessons: trainer only edits" on public.lessons as restrictive for update to authenticated
  using (private.presents_course(private.module_course(module_id))) with check (private.presents_course(private.module_course(module_id)));
create policy "lessons: trainer only removes" on public.lessons as restrictive for delete to authenticated
  using (private.presents_course(private.module_course(module_id)));
create policy "lesson_resources: trainer only adds" on public.lesson_resources as restrictive for insert to authenticated
  with check (private.presents_course(private.lesson_course(lesson_id)));
create policy "lesson_resources: trainer only edits" on public.lesson_resources as restrictive for update to authenticated
  using (private.presents_course(private.lesson_course(lesson_id))) with check (private.presents_course(private.lesson_course(lesson_id)));
create policy "lesson_resources: trainer only removes" on public.lesson_resources as restrictive for delete to authenticated
  using (private.presents_course(private.lesson_course(lesson_id)));
create policy "course_files: trainer only adds" on public.course_files as restrictive for insert to authenticated
  with check (private.presents_course(course_id));
create policy "course_files: trainer only edits" on public.course_files as restrictive for update to authenticated
  using (private.presents_course(course_id)) with check (private.presents_course(course_id));
create policy "course_files: trainer only removes" on public.course_files as restrictive for delete to authenticated
  using (private.presents_course(course_id));
create policy "question_bank: trainer only adds" on public.question_bank as restrictive for insert to authenticated
  with check (private.presents_course(course_id));
create policy "question_bank: trainer only edits" on public.question_bank as restrictive for update to authenticated
  using (private.presents_course(course_id)) with check (private.presents_course(course_id));
create policy "question_bank: trainer only removes" on public.question_bank as restrictive for delete to authenticated
  using (private.presents_course(course_id));
create policy "question_answers: trainer only adds" on public.question_answers as restrictive for insert to authenticated
  with check (exists (select 1 from public.question_bank q where q.id = question_id and private.presents_course(q.course_id)));
create policy "question_answers: trainer only edits" on public.question_answers as restrictive for update to authenticated
  using (exists (select 1 from public.question_bank q where q.id = question_id and private.presents_course(q.course_id))) with check (exists (select 1 from public.question_bank q where q.id = question_id and private.presents_course(q.course_id)));
create policy "question_answers: trainer only removes" on public.question_answers as restrictive for delete to authenticated
  using (exists (select 1 from public.question_bank q where q.id = question_id and private.presents_course(q.course_id)));
create policy "exams: trainer only adds" on public.exams as restrictive for insert to authenticated
  with check (private.presents_course(course_id));
create policy "exams: trainer only edits" on public.exams as restrictive for update to authenticated
  using (private.presents_course(course_id)) with check (private.presents_course(course_id));
create policy "exams: trainer only removes" on public.exams as restrictive for delete to authenticated
  using (private.presents_course(course_id));
create policy "exam_questions: trainer only adds" on public.exam_questions as restrictive for insert to authenticated
  with check (exists (select 1 from public.exams x where x.id = exam_id and private.presents_course(x.course_id)));
create policy "exam_questions: trainer only edits" on public.exam_questions as restrictive for update to authenticated
  using (exists (select 1 from public.exams x where x.id = exam_id and private.presents_course(x.course_id))) with check (exists (select 1 from public.exams x where x.id = exam_id and private.presents_course(x.course_id)));
create policy "exam_questions: trainer only removes" on public.exam_questions as restrictive for delete to authenticated
  using (exists (select 1 from public.exams x where x.id = exam_id and private.presents_course(x.course_id)));
create policy "question_cases: trainer only adds" on public.question_cases as restrictive for insert to authenticated
  with check (private.is_presenter());
create policy "question_cases: trainer only edits" on public.question_cases as restrictive for update to authenticated
  using (private.is_presenter()) with check (private.is_presenter());
create policy "question_cases: trainer only removes" on public.question_cases as restrictive for delete to authenticated
  using (private.is_presenter());
create policy "course-files: trainer only adds" on storage.objects as restrictive for insert to authenticated
  with check (bucket_id <> 'course-files' or private.presents_course(private.course_file_course(name)));
create policy "course-files: trainer only edits" on storage.objects as restrictive for update to authenticated
  using (bucket_id <> 'course-files' or private.presents_course(private.course_file_course(name))) with check (bucket_id <> 'course-files' or private.presents_course(private.course_file_course(name)));
create policy "course-files: trainer only removes" on storage.objects as restrictive for delete to authenticated
  using (bucket_id <> 'course-files' or private.presents_course(private.course_file_course(name)));
create policy "question-images: trainer only adds" on storage.objects as restrictive for insert to authenticated
  with check (bucket_id <> 'question-images' or private.is_presenter());
create policy "question-images: trainer only edits" on storage.objects as restrictive for update to authenticated
  using (bucket_id <> 'question-images' or private.is_presenter()) with check (bucket_id <> 'question-images' or private.is_presenter());
create policy "question-images: trainer only removes" on storage.objects as restrictive for delete to authenticated
  using (bucket_id <> 'question-images' or private.is_presenter());

-- The trainer publishes their own course, and takes it back to draft.
create or replace function public.set_course_published(p_course_id uuid, p_published boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.presents_course(p_course_id) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  update public.courses set status = case when p_published then 'published' else 'draft' end
  where id = p_course_id and status <> 'archived';
  if not found then
    raise exception 'The course is archived' using errcode = 'P0001', hint = 'archived';
  end if;
end $$;
revoke all on function public.set_course_published(uuid, boolean) from public, anon;
grant execute on function public.set_course_published(uuid, boolean) to authenticated;
