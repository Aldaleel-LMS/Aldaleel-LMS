-- A missing translation can be filled on an approved question; existing text and the key cannot change.
begin;

-- This file tests other rules; who may edit content is covered by 530_trainer_only_content.
do $$ declare p record; begin
  for p in select schemaname, tablename, policyname from pg_policies where policyname like '%: trainer only %' loop
    execute format('drop policy %I on %I.%I', p.policyname, p.schemaname, p.tablename);
  end loop;
end $$;
select plan(5);

insert into auth.users (id, email) values ('f1111111-1111-1111-1111-111111111111', 'f-admin@test.local');
insert into public.user_roles (user_id, role_code) values ('f1111111-1111-1111-1111-111111111111', 'admin');
select set_config('role', 'authenticated', true);
select set_config('request.jwt.claims', '{"sub":"f1111111-1111-1111-1111-111111111111","role":"authenticated"}', true);

insert into public.question_bank (id, stem_en) values ('f2000000-0000-0000-0000-000000000001', 'Q');
insert into public.question_answers (id, question_id, label_en, is_correct, sort_order) values
  ('f3000000-0000-0000-0000-000000000001', 'f2000000-0000-0000-0000-000000000001', 'A', true, 1),
  ('f3000000-0000-0000-0000-000000000002', 'f2000000-0000-0000-0000-000000000001', 'B', false, 2);
update public.question_bank set status = 'approved' where id = 'f2000000-0000-0000-0000-000000000001';

select lives_ok($$update public.question_bank set stem_ar = 'س' where id = 'f2000000-0000-0000-0000-000000000001'$$,
  'empty stem translation can be filled');
select lives_ok($$update public.question_answers set label_ar = 'أ' where id = 'f3000000-0000-0000-0000-000000000001'$$,
  'empty answer translation can be filled');
select throws_ok($$update public.question_bank set stem_ar = 'ص' where id = 'f2000000-0000-0000-0000-000000000001'$$,
  'P0001', null, 'existing translation stays locked');
select throws_ok($$update public.question_answers set label_en = 'C' where id = 'f3000000-0000-0000-0000-000000000001'$$,
  'P0001', null, 'existing answer text stays locked');
select throws_ok($$update public.question_answers set is_correct = true where id = 'f3000000-0000-0000-0000-000000000002'$$,
  'P0001', null, 'answer key stays locked');

select * from finish();
rollback;
