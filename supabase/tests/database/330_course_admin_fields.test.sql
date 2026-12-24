-- The courses screen: a course keeps its trainer and access period, and loses the trainer with the account.
begin;
select plan(3);

insert into auth.users (id, email, raw_user_meta_data) values
  ('fc000000-0000-0000-0000-000000000001', 'c-trainer@test.local', '{"full_name_ar":"مدرب"}');
insert into public.programs (id, slug, title_ar, title_en, status) values
  ('fc100000-0000-0000-0000-000000000001', 'c-prog', 'برنامج', 'Program', 'published');
insert into public.courses (id, program_id, slug, title_ar, title_en, trainer_id, access_days) values
  ('fc200000-0000-0000-0000-000000000001', 'fc100000-0000-0000-0000-000000000001', 'c-course', 'دورة', 'Course',
   'fc000000-0000-0000-0000-000000000001', 90);

select is((select access_days from public.courses where id = 'fc200000-0000-0000-0000-000000000001'), 90,
  'the access period is kept');
select throws_ok($$ update public.courses set access_days = 0 where id = 'fc200000-0000-0000-0000-000000000001' $$,
  '23514', null, 'the access period is at least a day');
delete from auth.users where id = 'fc000000-0000-0000-0000-000000000001';
select is((select trainer_id from public.courses where id = 'fc200000-0000-0000-0000-000000000001'), null,
  'deleting the trainer leaves the course');

select * from finish();
rollback;
