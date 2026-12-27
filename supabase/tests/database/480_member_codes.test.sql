-- Display numbers by account type.
begin;
select plan(5);

insert into auth.users (id, email) values
  ('f1111111-4800-1111-1111-111111111111', 'mc-one@test.local');
select matches((select member_code from public.profiles where id = 'f1111111-4800-1111-1111-111111111111'),
  '^USR-[0-9]{6}$', 'a new account is a numbered user');

insert into public.user_roles (user_id, role_code) values ('f1111111-4800-1111-1111-111111111111', 'trainer');
select matches((select member_code from public.profiles where id = 'f1111111-4800-1111-1111-111111111111'),
  '^TR-[0-9]{3}$', 'a trainer gets a trainer number');

insert into auth.users (id, email) values
  ('f2222222-4800-2222-2222-222222222222', 'mc-two@test.local');
select is((select count(*)::int from public.profiles where trainee_no =
  (select last_no from private.serial_counters where key = 'USR')), 1, 'the number given back is used again');

insert into public.user_roles (user_id, role_code) values ('f2222222-4800-2222-2222-222222222222', 'registrar');
select is((select member_code from public.profiles where id = 'f2222222-4800-2222-2222-222222222222'),
  'Admin', 'a manager shows as Admin');

delete from public.user_roles where user_id = 'f1111111-4800-1111-1111-111111111111' and role_code = 'trainer';
select matches((select member_code from public.profiles where id = 'f1111111-4800-1111-1111-111111111111'),
  '^USR-[0-9]{6}$', 'a former trainer is numbered as a user');

select * from finish();
rollback;
