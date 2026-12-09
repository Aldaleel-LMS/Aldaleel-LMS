-- Trainer phone and email: admins only, never public.
begin;
select plan(7);

select has_table('public', 'trainer_contacts', 'trainer_contacts exists');

insert into auth.users (id, email) values
  ('f5111111-1111-1111-1111-111111111111', 'tc-admin@test.local'),
  ('f5222222-2222-2222-2222-222222222222', 'tc-student@test.local');
insert into public.user_roles (user_id, role_code) values ('f5111111-1111-1111-1111-111111111111', 'admin');

create function pg_temp.as_user(p uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', p, 'role', 'authenticated')::text, true);
end $$;
create function pg_temp.as_anon() returns void language plpgsql as $$
begin
  perform set_config('role', 'anon', true);
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
end $$;
grant execute on all functions in schema pg_temp to anon, authenticated;

select pg_temp.as_user('f5111111-1111-1111-1111-111111111111');
insert into public.trainer_profiles (id, name_ar, is_published) values
  ('f5300000-0000-0000-0000-000000000001', 'مدرب', true);
select lives_ok($$ insert into public.trainer_contacts (trainer_id, phone, email)
  values ('f5300000-0000-0000-0000-000000000001', '+218 91 1234567', 'trainer@example.com') $$,
  'an admin saves a trainer phone and email');
select throws_ok($$ update public.trainer_contacts set email = 'not an email'
  where trainer_id = 'f5300000-0000-0000-0000-000000000001' $$,
  '23514', null, 'a malformed email is refused');

select pg_temp.as_user('f5222222-2222-2222-2222-222222222222');
select is_empty($$ select 1 from public.trainer_contacts $$, 'a signed-in non-admin sees no contacts');
select results_eq($$ select name_ar from public.trainer_profiles where id = 'f5300000-0000-0000-0000-000000000001' $$,
  array['مدرب'], 'the published profile itself stays public');

select pg_temp.as_anon();
select throws_ok($$ select 1 from public.trainer_contacts $$, '42501', null, 'anon cannot read contacts at all');

reset role;
delete from public.trainer_profiles where id = 'f5300000-0000-0000-0000-000000000001';
select is_empty($$ select 1 from public.trainer_contacts where trainer_id = 'f5300000-0000-0000-0000-000000000001' $$,
  'deleting a trainer deletes the contacts');

select * from finish();
rollback;
