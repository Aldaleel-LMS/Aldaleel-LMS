-- Trainers manage the courses, their content, question bank and exams (owner's decision).
-- Groups, trainees, prices, payments, users and certificates stay with the administration.
insert into public.role_permissions (role_code, permission_code) values
  ('trainer', 'catalog.manage'),
  ('trainer', 'exams.manage')
on conflict do nothing;
