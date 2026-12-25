-- Confirming a registration gives the trainee role; a pending one does not.
begin;
select plan(2);

insert into auth.users (id, email) values ('b1111111-3700-1111-1111-111111111111', 'es@test.local');
delete from public.user_roles where user_id = 'b1111111-3700-1111-1111-111111111111';
insert into public.programs (id, slug, title_ar, title_en, status) values
  ('b3000000-3700-0000-0000-000000000001', 'es-prog', 'برنامج', 'Program', 'published');
insert into public.courses (id, program_id, slug, title_ar, title_en, status) values
  ('b4000000-3700-0000-0000-000000000001', 'b3000000-3700-0000-0000-000000000001', 'es-course', 'دورة', 'Course', 'published');
insert into public.course_groups (id, course_id, code, status, capacity, delivery_option_id)
select 'b5000000-3700-0000-0000-000000000001', 'b4000000-3700-0000-0000-000000000001', 'ES-1', 'open', 5, id
from public.delivery_options limit 1;
insert into public.enrollments (id, user_id, group_id, status) values
  ('b6000000-3700-0000-0000-000000000001', 'b1111111-3700-1111-1111-111111111111', 'b5000000-3700-0000-0000-000000000001', 'pending');

select ok(not exists (select 1 from public.user_roles
                      where user_id = 'b1111111-3700-1111-1111-111111111111' and role_code = 'student'),
  'a pending registration gives no role');
update public.enrollments set status = 'confirmed' where id = 'b6000000-3700-0000-0000-000000000001';
select ok(exists (select 1 from public.user_roles
                  where user_id = 'b1111111-3700-1111-1111-111111111111' and role_code = 'student'),
  'a confirmed registration makes a trainee');

select * from finish();
rollback;
