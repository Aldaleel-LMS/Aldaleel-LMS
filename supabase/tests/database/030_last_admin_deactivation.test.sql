begin;
select plan(2);

insert into auth.users (id, email) values
  ('55555555-5555-5555-5555-555555555555', 'solo-admin@test.local'),
  ('66666666-6666-6666-6666-666666666666', 'second@test.local');
insert into public.user_roles (user_id, role_code)
values ('55555555-5555-5555-5555-555555555555', 'admin');

select throws_ok(
  $$ update public.profiles set is_active = false where id = '55555555-5555-5555-5555-555555555555' $$,
  'P0001', 'Cannot deactivate the last active administrator',
  'the only active admin cannot be deactivated'
);
select throws_ok(
  $$ delete from auth.users where id = '55555555-5555-5555-5555-555555555555' $$,
  'P0001', 'Cannot remove the last active administrator',
  'deleting the last admin account is blocked'
);

select * from finish();
rollback;
