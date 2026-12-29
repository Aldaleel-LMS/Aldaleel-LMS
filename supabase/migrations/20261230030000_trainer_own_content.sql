-- Each trainer of a course has their own content (owner's decision): lessons, files, questions and
-- exams belong to the trainer who added them. Other trainers do not see them, and a trainee sees the
-- content of the trainer of their own group. Content with no owner is shared, as before.

create table public.course_trainers (
  course_id  uuid not null references public.courses (id) on delete cascade,
  trainer_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (course_id, trainer_id)
);
create index course_trainers_trainer_idx on public.course_trainers (trainer_id);
alter table public.course_trainers enable row level security;
revoke all on public.course_trainers from anon, authenticated;
grant select, insert, delete on public.course_trainers to authenticated;
create policy "course_trainers: read" on public.course_trainers for select to authenticated
  using (trainer_id = (select auth.uid()) or (select private.has_permission('catalog.manage')));
create policy "course_trainers: admin adds" on public.course_trainers for insert to authenticated
  with check ((select private.has_permission('catalog.manage')));
create policy "course_trainers: admin removes" on public.course_trainers for delete to authenticated
  using ((select private.has_permission('catalog.manage')));

alter table public.course_modules add column owner_id uuid references public.profiles (id) on delete set null;
alter table public.course_files add column owner_id uuid references public.profiles (id) on delete set null;
alter table public.question_bank add column owner_id uuid references public.profiles (id) on delete set null;
alter table public.exams add column owner_id uuid references public.profiles (id) on delete set null;

create or replace function private.presents_course(p_course_id uuid)
returns boolean language sql stable security definer set search_path to '' as $$
  select private.has_permission('groups.teach') and (
    exists (select 1 from public.course_trainers a where a.course_id = p_course_id and a.trainer_id = (select auth.uid()))
    or exists (select 1 from public.courses c where c.id = p_course_id and c.trainer_id = (select auth.uid()))
    or exists (
      select 1 from public.group_trainers t join public.course_groups g on g.id = t.group_id
      where g.course_id = p_course_id and t.trainer_id = (select auth.uid())));
$$;

create or replace function private.is_presenter()
returns boolean language sql stable security definer set search_path to '' as $$
  select private.has_permission('groups.teach') and (
    exists (select 1 from public.course_trainers a where a.trainer_id = (select auth.uid()))
    or exists (select 1 from public.courses c where c.trainer_id = (select auth.uid()))
    or exists (select 1 from public.group_trainers t where t.trainer_id = (select auth.uid())));
$$;

-- Is this the trainer the user learns this course with?
create function private.learns_from(p_user uuid, p_course uuid, p_owner uuid)
returns boolean language sql stable security definer set search_path to '' as $$
  select exists (
    select 1 from public.enrollments e join public.course_groups g on g.id = e.group_id
    where e.user_id = p_user and g.course_id = p_course and e.status in ('confirmed', 'completed')
      and (e.trainer_id = p_owner
        or exists (select 1 from public.group_trainers t where t.group_id = g.id and t.trainer_id = p_owner)));
$$;

create function private.sees_content(p_course uuid, p_owner uuid)
returns boolean language sql stable security definer set search_path to '' as $$
  select p_owner is null or p_owner = (select auth.uid())
    or private.has_permission('catalog.manage') or private.has_permission('exams.manage')
    or private.has_package_access(p_course, array['content'])
    or private.learns_from((select auth.uid()), p_course, p_owner);
$$;

create function private.module_owner(p_module uuid)
returns uuid language sql stable security definer set search_path to '' as $$
  select owner_id from public.course_modules where id = p_module;
$$;

create function private.can_see_file(p_name text)
returns boolean language sql stable security definer set search_path to '' as $$
  with used as (
    select course_id, owner_id from public.course_files where storage_path = p_name
    union all
    select m.course_id, m.owner_id from public.lesson_resources r
    join public.lessons l on l.id = r.lesson_id join public.course_modules m on m.id = l.module_id
    where r.storage_path = p_name)
  select not exists (select 1 from used) or exists (select 1 from used u where private.sees_content(u.course_id, u.owner_id));
$$;

create function private.file_of_another(p_name text)
returns boolean language sql stable security definer set search_path to '' as $$
  select exists (select 1 from public.course_files f
                 where f.storage_path = p_name and f.owner_id <> (select auth.uid()))
    or exists (select 1 from public.lesson_resources r
               join public.lessons l on l.id = r.lesson_id join public.course_modules m on m.id = l.module_id
               where r.storage_path = p_name and m.owner_id <> (select auth.uid()));
$$;

revoke all on function private.learns_from(uuid, uuid, uuid), private.sees_content(uuid, uuid),
  private.module_owner(uuid), private.can_see_file(text), private.file_of_another(text) from public;
grant execute on function private.learns_from(uuid, uuid, uuid), private.sees_content(uuid, uuid),
  private.module_owner(uuid), private.can_see_file(text), private.file_of_another(text) to authenticated;

-- What a trainer adds is theirs. Only the administration can move it to another trainer.
create function private.set_content_owner()
returns trigger language plpgsql security definer set search_path to '' as $$
begin
  if tg_op = 'UPDATE' then
    if (select auth.uid()) is not null and not private.has_permission('catalog.manage') then
      new.owner_id := old.owner_id;
    end if;
  elsif new.owner_id is null and private.presents_course(new.course_id) then
    new.owner_id := (select auth.uid());
  end if;
  return new;
end $$;

-- A trainer does not see the others' units, so a taken unit number moves to the next free one.
create function private.next_unit_number()
returns trigger language plpgsql security definer set search_path to '' as $$
begin
  if exists (select 1 from public.course_modules where course_id = new.course_id and sort_order = new.sort_order) then
    select max(sort_order) + 1 into new.sort_order from public.course_modules where course_id = new.course_id;
  end if;
  return new;
end $$;
create trigger course_modules_next_number before insert on public.course_modules
  for each row execute function private.next_unit_number();

create trigger course_modules_owner before insert or update on public.course_modules
  for each row execute function private.set_content_owner();

create trigger course_files_owner before insert or update on public.course_files
  for each row execute function private.set_content_owner();

create trigger question_bank_owner before insert or update on public.question_bank
  for each row execute function private.set_content_owner();

create trigger exams_owner before insert or update on public.exams
  for each row execute function private.set_content_owner();

create policy "course_modules: trainer only own reads" on public.course_modules as restrictive for select to authenticated
  using (private.sees_content(course_id, owner_id));

create policy "course_modules: trainer only own adds" on public.course_modules as restrictive for insert to authenticated
  with check ((owner_id is null or owner_id = (select auth.uid())));
create policy "course_modules: trainer only own edits" on public.course_modules as restrictive for update to authenticated
  using ((owner_id is null or owner_id = (select auth.uid()))) with check ((owner_id is null or owner_id = (select auth.uid())));
create policy "course_modules: trainer only own removes" on public.course_modules as restrictive for delete to authenticated
  using ((owner_id is null or owner_id = (select auth.uid())));

create policy "course_files: trainer only own reads" on public.course_files as restrictive for select to authenticated
  using (private.sees_content(course_id, owner_id));

create policy "course_files: trainer only own adds" on public.course_files as restrictive for insert to authenticated
  with check ((owner_id is null or owner_id = (select auth.uid())));
create policy "course_files: trainer only own edits" on public.course_files as restrictive for update to authenticated
  using ((owner_id is null or owner_id = (select auth.uid()))) with check ((owner_id is null or owner_id = (select auth.uid())));
create policy "course_files: trainer only own removes" on public.course_files as restrictive for delete to authenticated
  using ((owner_id is null or owner_id = (select auth.uid())));

create policy "exams: trainer only own reads" on public.exams as restrictive for select to authenticated
  using (private.sees_content(course_id, owner_id));

create policy "exams: trainer only own adds" on public.exams as restrictive for insert to authenticated
  with check ((owner_id is null or owner_id = (select auth.uid())));
create policy "exams: trainer only own edits" on public.exams as restrictive for update to authenticated
  using ((owner_id is null or owner_id = (select auth.uid()))) with check ((owner_id is null or owner_id = (select auth.uid())));
create policy "exams: trainer only own removes" on public.exams as restrictive for delete to authenticated
  using ((owner_id is null or owner_id = (select auth.uid())));

create policy "question_bank: trainer only own reads" on public.question_bank as restrictive for select to authenticated
  using (created_by = (select auth.uid()) or private.sees_content(course_id, owner_id));

create policy "question_bank: trainer only own adds" on public.question_bank as restrictive for insert to authenticated
  with check ((owner_id is null or owner_id = (select auth.uid())));
create policy "question_bank: trainer only own edits" on public.question_bank as restrictive for update to authenticated
  using ((owner_id is null or owner_id = (select auth.uid()))) with check ((owner_id is null or owner_id = (select auth.uid())));
create policy "question_bank: trainer only own removes" on public.question_bank as restrictive for delete to authenticated
  using ((owner_id is null or owner_id = (select auth.uid())));

create policy "lessons: trainer only own reads" on public.lessons as restrictive for select to authenticated
  using (is_free_preview or private.sees_content(private.module_course(module_id), private.module_owner(module_id)));

create policy "lessons: trainer only own adds" on public.lessons as restrictive for insert to authenticated
  with check (coalesce(private.module_owner(module_id) = (select auth.uid()), true));
create policy "lessons: trainer only own edits" on public.lessons as restrictive for update to authenticated
  using (coalesce(private.module_owner(module_id) = (select auth.uid()), true)) with check (coalesce(private.module_owner(module_id) = (select auth.uid()), true));
create policy "lessons: trainer only own removes" on public.lessons as restrictive for delete to authenticated
  using (coalesce(private.module_owner(module_id) = (select auth.uid()), true));

create policy "lesson_resources: trainer only own adds" on public.lesson_resources as restrictive for insert to authenticated
  with check (exists (select 1 from public.lessons l where l.id = lesson_id and coalesce(private.module_owner(l.module_id) = (select auth.uid()), true)));
create policy "lesson_resources: trainer only own edits" on public.lesson_resources as restrictive for update to authenticated
  using (exists (select 1 from public.lessons l where l.id = lesson_id and coalesce(private.module_owner(l.module_id) = (select auth.uid()), true))) with check (exists (select 1 from public.lessons l where l.id = lesson_id and coalesce(private.module_owner(l.module_id) = (select auth.uid()), true)));
create policy "lesson_resources: trainer only own removes" on public.lesson_resources as restrictive for delete to authenticated
  using (exists (select 1 from public.lessons l where l.id = lesson_id and coalesce(private.module_owner(l.module_id) = (select auth.uid()), true)));

create policy "question_answers: trainer only own reads" on public.question_answers as restrictive for select to authenticated
  using (exists (select 1 from public.question_bank q where q.id = question_id));

create policy "question_answers: trainer only own adds" on public.question_answers as restrictive for insert to authenticated
  with check (exists (select 1 from public.question_bank q where q.id = question_id and (q.owner_id is null or q.owner_id = (select auth.uid()))));
create policy "question_answers: trainer only own edits" on public.question_answers as restrictive for update to authenticated
  using (exists (select 1 from public.question_bank q where q.id = question_id and (q.owner_id is null or q.owner_id = (select auth.uid())))) with check (exists (select 1 from public.question_bank q where q.id = question_id and (q.owner_id is null or q.owner_id = (select auth.uid()))));
create policy "question_answers: trainer only own removes" on public.question_answers as restrictive for delete to authenticated
  using (exists (select 1 from public.question_bank q where q.id = question_id and (q.owner_id is null or q.owner_id = (select auth.uid()))));

create policy "exam_questions: trainer only own reads" on public.exam_questions as restrictive for select to authenticated
  using (exists (select 1 from public.exams x where x.id = exam_id));

create policy "exam_questions: trainer only own adds" on public.exam_questions as restrictive for insert to authenticated
  with check (exists (select 1 from public.exams x where x.id = exam_id and (x.owner_id is null or x.owner_id = (select auth.uid())))
    and exists (select 1 from public.question_bank q where q.id = question_id and (q.owner_id is null or q.owner_id = (select auth.uid()))));
create policy "exam_questions: trainer only own edits" on public.exam_questions as restrictive for update to authenticated
  using (exists (select 1 from public.exams x where x.id = exam_id and (x.owner_id is null or x.owner_id = (select auth.uid())))
    and exists (select 1 from public.question_bank q where q.id = question_id and (q.owner_id is null or q.owner_id = (select auth.uid())))) with check (exists (select 1 from public.exams x where x.id = exam_id and (x.owner_id is null or x.owner_id = (select auth.uid())))
    and exists (select 1 from public.question_bank q where q.id = question_id and (q.owner_id is null or q.owner_id = (select auth.uid()))));
create policy "exam_questions: trainer only own removes" on public.exam_questions as restrictive for delete to authenticated
  using (exists (select 1 from public.exams x where x.id = exam_id and (x.owner_id is null or x.owner_id = (select auth.uid())))
    and exists (select 1 from public.question_bank q where q.id = question_id and (q.owner_id is null or q.owner_id = (select auth.uid()))));

create policy "course-files: trainer only own reads" on storage.objects as restrictive for select to authenticated
  using (bucket_id <> 'course-files' or owner_id = (select auth.uid())::text or private.can_see_file(name));
create policy "course-files: trainer only own edits" on storage.objects as restrictive for update to authenticated
  using (bucket_id <> 'course-files' or not private.file_of_another(name));
create policy "course-files: trainer only own removes" on storage.objects as restrictive for delete to authenticated
  using (bucket_id <> 'course-files' or not private.file_of_another(name));

-- The functions that read content for the caller follow the same rule.

create or replace function private.has_course_access(p_course_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select (select auth.uid()) is not null and (
    exists (
      select 1 from public.enrollments e join public.course_groups g on g.id = e.group_id
      where g.course_id = p_course_id and e.user_id = (select auth.uid())
        and e.status in ('confirmed', 'completed')
        and (e.expires_at is null or e.expires_at > now())
    )
    or private.has_package_access(p_course_id, array['content'])
    or (private.has_permission('groups.teach') and exists (
      select 1 from public.group_trainers t join public.course_groups g on g.id = t.group_id
      where g.course_id = p_course_id and t.trainer_id = (select auth.uid())
    ))
    or (private.has_permission('groups.teach') and exists (
      select 1 from public.course_trainers a where a.course_id = p_course_id and a.trainer_id = (select auth.uid())
    ))
    or private.has_permission('catalog.manage')
  );
$$;

create or replace function private.can_take_exam(p_exam_id uuid)
returns boolean
language sql stable security definer set search_path = ''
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
            and (e.expires_at is null or e.expires_at > now())
            and g.course_id = x.course_id and (x.group_id is null or g.id = x.group_id)
            and (x.owner_id is null or private.learns_from(e.user_id, x.course_id, x.owner_id))
        )
    )
  );
$$;

create or replace function public.my_exams()
returns table(exam_id uuid, course_id uuid, title_ar text, title_en text, type text, duration_min integer, question_count integer, pass_score numeric, max_attempts integer, opens_at timestamptz, closes_at timestamptz, attempts_used integer, best_score numeric, passed boolean, open_attempt uuid, last_attempt uuid)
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
      and (e.expires_at is null or e.expires_at > now())
      and g.course_id = x.course_id and (x.group_id is null or g.id = x.group_id)
      and (x.owner_id is null or private.learns_from(v_uid, x.course_id, x.owner_id))))
  order by x.closes_at nulls last, x.created_at;
end;
$$;

create or replace function private.teaches_exam(p_exam_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.has_permission('groups.teach') and exists (
    select 1 from public.exams x
    join public.course_groups g on g.course_id = x.course_id and (x.group_id is null or g.id = x.group_id)
    join public.group_trainers t on t.group_id = g.id
    where x.id = p_exam_id and t.trainer_id = (select auth.uid())
      and (x.owner_id is null or x.owner_id = t.trainer_id)
  );
$$;

create or replace function public.my_course_progress(p_course_ids uuid[])
returns table (course_id uuid, total integer, completed integer)
language sql
stable
security definer
set search_path = ''
as $$
  select m.course_id, count(l.id)::int,
         count(p.completed_at)::int
  from public.course_modules m
  join public.lessons l on l.module_id = m.id
  left join public.lesson_progress p on p.lesson_id = l.id and p.user_id = (select auth.uid())
  where m.course_id = any (p_course_ids) and private.has_course_access(m.course_id)
    and private.sees_content(m.course_id, m.owner_id)
  group by m.course_id;
$$;

create or replace function private.completion_blocker(p_user uuid, p_course uuid)
returns text language sql stable security definer set search_path = ''
as $$
  select case
    when not exists (select 1 from public.lessons l join public.course_modules m on m.id = l.module_id
                     where m.course_id = p_course and (m.owner_id is null or private.learns_from(p_user, p_course, m.owner_id)))
      or exists (select 1 from public.lessons l join public.course_modules m on m.id = l.module_id
                 where m.course_id = p_course and (m.owner_id is null or private.learns_from(p_user, p_course, m.owner_id)) and not exists (
                   select 1 from public.lesson_progress lp
                   where lp.lesson_id = l.id and lp.user_id = p_user and lp.completed_at is not null))
      then 'lessons'
    when not exists (select 1 from public.exam_attempts a join public.exams x on x.id = a.exam_id
                     where a.user_id = p_user and x.course_id = p_course and x.type = 'final' and (x.owner_id is null or private.learns_from(p_user, p_course, x.owner_id))
                       and x.status = 'published' and a.status = 'submitted' and a.passed is true and a.score >= 70)
      then 'final'
    when coalesce((select d.require_domain_exams from public.certificate_designs d where d.course_id = p_course), false)
      and exists (select 1 from public.exams x
                  where x.course_id = p_course and x.type = 'quiz' and (x.owner_id is null or private.learns_from(p_user, p_course, x.owner_id)) and x.status = 'published' and not exists (
                    select 1 from public.exam_attempts a
                    where a.exam_id = x.id and a.user_id = p_user and a.status = 'submitted' and a.passed is true))
      then 'domains'
  end;
$$;

create or replace function public.course_outline(p_course_id uuid)
returns table (
  module_id uuid, module_title_ar text, module_title_en text, module_order integer,
  lesson_id uuid, lesson_title_ar text, lesson_title_en text, lesson_type text,
  duration_min integer, is_free_preview boolean, lesson_order integer
)
language sql
stable
security definer
set search_path = ''
as $$
  select m.id, m.title_ar, m.title_en, m.sort_order,
         l.id, l.title_ar, l.title_en, l.type, l.duration_min, l.is_free_preview, l.sort_order
  from public.course_modules m
  left join public.lessons l on l.module_id = m.id and not l.is_hidden
  where m.course_id = p_course_id
    and private.is_course_public(p_course_id)
    -- A registered trainee sees their own trainer's units.
    and (m.owner_id is null or private.sees_content(p_course_id, m.owner_id)
      or not exists (select 1 from public.enrollments e join public.course_groups g on g.id = e.group_id
                     where g.course_id = p_course_id and e.user_id = (select auth.uid()) and e.status <> 'cancelled'))
  order by m.sort_order, l.sort_order;
$$;
