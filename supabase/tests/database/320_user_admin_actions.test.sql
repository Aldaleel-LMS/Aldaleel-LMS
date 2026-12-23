-- The users screen: only an administrator enables or disables accounts, never their own.
begin;
select plan(7);

insert into auth.users (id, email, raw_user_meta_data) values
  ('fb000000-0000-0000-0000-000000000001', 'u-admin@test.local', '{"full_name_ar":"مدير"}'),
  ('fb000000-0000-0000-0000-000000000002', 'u-student@test.local', '{"full_name_ar":"طالب"}');
insert into public.user_roles (user_id, role_code) values
  ('fb000000-0000-0000-0000-000000000001', 'admin');

create function pg_temp.as_user(p uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', p, 'role', 'authenticated')::text, true);
end $$;
grant execute on all functions in schema pg_temp to authenticated;

select pg_temp.as_user('fb000000-0000-0000-0000-000000000002');
select throws_ok($$ select public.admin_set_user_active('fb000000-0000-0000-0000-000000000001', false) $$,
  '42501', null, 'a student cannot disable an account');
select throws_ok($$ update public.profiles set is_active = false where id = 'fb000000-0000-0000-0000-000000000002' $$,
  '42501', null, 'is_active is not a column clients may write');

select pg_temp.as_user('fb000000-0000-0000-0000-000000000001');
select throws_ok($$ select public.admin_set_user_active('fb000000-0000-0000-0000-000000000001', false) $$,
  '42501', null, 'an admin cannot disable their own account');
select lives_ok($$ select public.admin_set_user_active('fb000000-0000-0000-0000-000000000002', false) $$,
  'an admin disables another account');
select is((select is_active from public.profiles where id = 'fb000000-0000-0000-0000-000000000002'), false,
  'the account is disabled');
select lives_ok($$ select public.admin_log_credential_change('fb000000-0000-0000-0000-000000000002', 'user_delete') $$,
  'a deletion can be recorded');

select lives_ok($$ select public.admin_log_credential_change('fb000000-0000-0000-0000-000000000002', 'password_reset') $$,
  'a password reset can be recorded');

select * from finish();
rollback;
