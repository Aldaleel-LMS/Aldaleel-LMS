-- Each question type is approved only when it has what it needs.
begin;

-- This file tests other rules; who may edit content is covered by 530_trainer_only_content.
do $$ declare p record; begin
  for p in select schemaname, tablename, policyname from pg_policies where policyname like '%: trainer only %' loop
    execute format('drop policy %I on %I.%I', p.policyname, p.schemaname, p.tablename);
  end loop;
end $$;
select plan(7);

insert into auth.users (id, email) values ('a1111111-3400-1111-1111-111111111111', 'qt-admin@test.local');
insert into public.user_roles (user_id, role_code) values ('a1111111-3400-1111-1111-111111111111', 'admin');
select set_config('role', 'authenticated', true);
select set_config('request.jwt.claims', '{"sub":"a1111111-3400-1111-1111-111111111111","role":"authenticated"}', true);

insert into public.question_bank (id, stem_en, type) values
  ('a2000000-3400-0000-0000-000000000001', 'multiple', 'multiple'),
  ('a2000000-3400-0000-0000-000000000002', 'matching', 'matching'),
  ('a2000000-3400-0000-0000-000000000003', 'point', 'point_click'),
  ('a2000000-3400-0000-0000-000000000004', 'graphic', 'graphic');
insert into public.question_answers (question_id, label_en, is_correct) values
  ('a2000000-3400-0000-0000-000000000001', 'A', true),
  ('a2000000-3400-0000-0000-000000000001', 'B', false),
  ('a2000000-3400-0000-0000-000000000001', 'C', false),
  ('a2000000-3400-0000-0000-000000000004', 'A', true),
  ('a2000000-3400-0000-0000-000000000004', 'B', false);
insert into public.question_answers (question_id, label_en, match_en, is_correct) values
  ('a2000000-3400-0000-0000-000000000002', 'Left 1', 'Right 1', true),
  ('a2000000-3400-0000-0000-000000000002', 'Left 2', 'Right 2', true);
insert into public.question_answers (question_id, label_en, area, is_correct) values
  ('a2000000-3400-0000-0000-000000000003', 'Area 1', '{10,10,20,20}', true);

select throws_ok($$update public.question_bank set status = 'approved' where id = 'a2000000-3400-0000-0000-000000000001'$$,
  'P0001', null, 'multiple response needs two correct answers');
update public.question_answers set is_correct = true
  where question_id = 'a2000000-3400-0000-0000-000000000001' and label_en = 'B';
select lives_ok($$update public.question_bank set status = 'approved' where id = 'a2000000-3400-0000-0000-000000000001'$$,
  'multiple response with two correct answers is approved');
select lives_ok($$update public.question_bank set status = 'approved' where id = 'a2000000-3400-0000-0000-000000000002'$$,
  'matching with complete pairs is approved');
select throws_ok($$update public.question_bank set status = 'approved' where id = 'a2000000-3400-0000-0000-000000000003'$$,
  'P0001', null, 'point and click needs a picture');
select lives_ok($$update public.question_bank set status = 'approved', image_path = 'a3000000-3400-0000-0000-000000000001.png'
  where id = 'a2000000-3400-0000-0000-000000000003'$$, 'point and click with a picture is approved');
select throws_ok($$update public.question_bank set status = 'approved' where id = 'a2000000-3400-0000-0000-000000000004'$$,
  'P0001', null, 'graphic question needs a picture');
select throws_ok($$update public.question_bank set type = 'single' where id = 'a2000000-3400-0000-0000-000000000002'$$,
  'P0001', null, 'the type of an approved question is locked');

select * from finish();
rollback;
