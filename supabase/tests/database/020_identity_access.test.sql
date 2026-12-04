-- RLS and integrity tests for identity and access (migration 0001/0002).
begin;
select plan(30);

-- ---------------------------------------------------------------- fixtures
insert into auth.users (id, email, raw_user_meta_data) values
  ('11111111-1111-1111-1111-111111111111', 'student@test.local', '{"full_name_ar":"متدرب","locale":"en"}'),
  ('22222222-2222-2222-2222-222222222222', 'other@test.local',   '{}'),
  ('33333333-3333-3333-3333-333333333333', 'admin@test.local',   '{}'),
  ('44444444-4444-4444-4444-444444444444', 'admin2@test.local',  '{"locale":"xx"}');

-- bootstrap the first admin the way docs/FIRST_ADMIN.md does (no JWT = system)
insert into public.user_roles (user_id, role_code)
values ('33333333-3333-3333-3333-333333333333', 'admin');

insert into public.site_settings (key, value_ar, value_en, is_public) values
  ('site.name',     'الدليل الرقمي', 'Aldaleel Raqamee', true),
  ('internal.note', 'خاص',           'private',          false);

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
create function pg_temp.reset_role() returns void language plpgsql as $$
begin
  perform set_config('role', 'postgres', true);
  perform set_config('request.jwt.claims', '', true);
end $$;
grant execute on all functions in schema pg_temp to anon, authenticated;

-- ---------------------------------------------------------------- signup trigger
select results_eq(
  $$ select role_code from public.user_roles where user_id = '11111111-1111-1111-1111-111111111111' $$,
  array['student'],
  'a new account gets the student role by default'
);
select is(
  (select locale from public.profiles where id = '11111111-1111-1111-1111-111111111111'),
  'en', 'signup metadata locale is stored'
);
select is(
  (select locale from public.profiles where id = '44444444-4444-4444-4444-444444444444'),
  'ar', 'an invalid locale falls back to ar'
);
select is(
  (select full_name_ar from public.profiles where id = '11111111-1111-1111-1111-111111111111'),
  'متدرب', 'signup metadata Arabic name is stored'
);

-- ---------------------------------------------------------------- student
select pg_temp.as_user('11111111-1111-1111-1111-111111111111');

select results_eq(
  $$ select id from public.profiles $$,
  array['11111111-1111-1111-1111-111111111111'::uuid],
  'a student sees only their own profile'
);
select results_eq(
  $$ select role_code from public.user_roles $$,
  array['student'],
  'a student sees only their own roles'
);
select lives_ok(
  $$ update public.profiles set full_name_en = 'Student' where id = '11111111-1111-1111-1111-111111111111' $$,
  'a student can edit their own name'
);
select throws_ok(
  $$ update public.profiles set is_active = false where id = '11111111-1111-1111-1111-111111111111' $$,
  '42501', null,
  'a student cannot change their own active flag'
);
select is_empty(
  $$ update public.profiles set full_name_en = 'hacked' where id = '22222222-2222-2222-2222-222222222222' returning id $$,
  'a student cannot edit another profile'
);
select throws_ok(
  $$ insert into public.user_roles (user_id, role_code) values ('11111111-1111-1111-1111-111111111111', 'admin') $$,
  '42501', null,
  'a student cannot grant themselves the admin role'
);
select is_empty(
  $$ delete from public.user_roles where user_id = '33333333-3333-3333-3333-333333333333' returning user_id $$,
  'a student cannot revoke anyone''s role'
);
select is_empty($$ select id from public.audit_logs $$, 'a student cannot read the audit log');
select throws_ok(
  $$ insert into public.roles (code, name_ar, name_en) values ('trainer', 'x', 'x') $$,
  '42501', null,
  'a student cannot write reference roles'
);
select isnt_empty($$ select code from public.permissions $$, 'a signed-in user can read permissions');
select results_eq(
  $$ select key from public.site_settings order by key $$,
  array['site.name'],
  'a student sees only public site settings'
);
select ok(not private.has_role('admin'), 'has_role(admin) is false for a student');
select ok(private.has_permission('exams.take'), 'a student holds exams.take');
select ok(not private.has_permission('payments.review'), 'a student does not hold payments.review');

-- ---------------------------------------------------------------- anon
select pg_temp.as_anon();
select throws_ok($$ select * from public.profiles $$, '42501', null, 'anon cannot read profiles');
select throws_ok($$ select * from public.audit_logs $$, '42501', null, 'anon cannot read the audit log');
select results_eq(
  $$ select key from public.site_settings $$,
  array['site.name'],
  'anon sees only public site settings'
);

-- ---------------------------------------------------------------- admin
select pg_temp.as_user('33333333-3333-3333-3333-333333333333');

select is(
  (select count(*)::int from public.profiles), 4, 'an admin sees all profiles'
);
select lives_ok(
  $$ insert into public.user_roles (user_id, role_code) values ('22222222-2222-2222-2222-222222222222', 'trainer') $$,
  'an admin can grant a role'
);
select is(
  (select granted_by from public.user_roles
   where user_id = '22222222-2222-2222-2222-222222222222' and role_code = 'trainer'),
  '33333333-3333-3333-3333-333333333333'::uuid,
  'granted_by is stamped with the acting admin'
);
select is(
  (select actor_id from public.audit_logs
   where entity = 'user_roles' and entity_id = '22222222-2222-2222-2222-222222222222:trainer'),
  '33333333-3333-3333-3333-333333333333'::uuid,
  'the role grant is written to the audit log with the actor'
);
select throws_ok(
  $$ delete from public.user_roles where user_id = '33333333-3333-3333-3333-333333333333' and role_code = 'admin' $$,
  'P0001', 'Cannot remove the last active administrator',
  'the last admin cannot remove their own admin role'
);
select throws_ok(
  $$ insert into public.audit_logs (action, entity) values ('insert', 'fake') $$,
  '42501', null,
  'even an admin cannot write to the audit log directly'
);
select throws_ok(
  $$ delete from public.audit_logs $$,
  '42501', null,
  'even an admin cannot delete audit entries'
);

-- second admin makes removal possible
select lives_ok(
  $$ insert into public.user_roles (user_id, role_code) values ('44444444-4444-4444-4444-444444444444', 'admin') $$,
  'an admin can appoint a second admin'
);
select lives_ok(
  $$ delete from public.user_roles where user_id = '33333333-3333-3333-3333-333333333333' and role_code = 'admin' $$,
  'with another active admin, an admin role can be removed'
);

select pg_temp.reset_role();
select * from finish();
rollback;
