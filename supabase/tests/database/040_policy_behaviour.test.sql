-- Policy behaviour across roles: settings visibility, profile edits, role writes.
begin;
select plan(10);

insert into auth.users (id, email) values
  ('77777777-7777-7777-7777-777777777777', 'p-student@test.local'),
  ('88888888-8888-8888-8888-888888888888', 'p-admin@test.local');
insert into public.user_roles (user_id, role_code)
values ('88888888-8888-8888-8888-888888888888', 'admin');
insert into public.site_settings (key, value_en, is_public) values
  ('p.public', 'pub', true), ('p.private', 'priv', false);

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

-- anon
select pg_temp.as_anon();
select results_eq($$ select key from public.site_settings where key like 'p.%' $$,
  array['p.public'], 'anon reads only public settings');

-- student
select pg_temp.as_user('77777777-7777-7777-7777-777777777777');
select results_eq($$ select key from public.site_settings where key like 'p.%' $$,
  array['p.public'], 'a student reads only public settings');
select is((select count(*)::int from public.profiles), 1, 'a student sees only their own profile');
update public.profiles set full_name_en = 'Hacked' where id = '88888888-8888-8888-8888-888888888888';
select throws_ok($$ update public.profiles set is_active = false where id = '77777777-7777-7777-7777-777777777777' $$,
  '42501', null, 'a student cannot change is_active, even on their own row');
select throws_ok($$ insert into public.roles (code, name_ar, name_en) values ('admin', 'x', 'x') $$,
  '42501', null, 'a student cannot write roles');
select throws_ok($$ insert into public.site_settings (key, value_en) values ('p.evil', 'x') $$,
  '42501', null, 'a student cannot write settings');

-- admin
select pg_temp.as_user('88888888-8888-8888-8888-888888888888');
select is((select full_name_en from public.profiles where id = '88888888-8888-8888-8888-888888888888'),
  null, 'the student''s update on another profile changed nothing');
select results_eq($$ select key from public.site_settings where key like 'p.%' order by key $$,
  array['p.private', 'p.public'], 'an admin reads private settings too');
update public.profiles set full_name_en = 'Named by admin' where id = '77777777-7777-7777-7777-777777777777';
select is((select full_name_en from public.profiles where id = '77777777-7777-7777-7777-777777777777'),
  'Named by admin', 'an admin can edit another profile''s name');
select is((select count(*)::int from public.user_roles where user_id = '77777777-7777-7777-7777-777777777777'),
  1, 'an admin sees other users'' roles');

select * from finish();
rollback;
