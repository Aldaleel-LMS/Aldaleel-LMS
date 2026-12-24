-- Courses screen: who is responsible for a course, and for how long a registration gives access.
alter table public.courses
  add column trainer_id uuid references public.profiles (id) on delete set null,
  add column access_days integer check (access_days between 1 and 3650);

create index courses_trainer_idx on public.courses (trainer_id);
