-- Every account gets its own number, and nobody can change it.
begin;
select plan(3);

insert into auth.users (id, email) values
  ('a1111111-4400-1111-1111-111111111111', 'pn-one@test.local'),
  ('a2222222-4400-2222-2222-222222222222', 'pn-two@test.local');

select ok((select participant_no > 1000 from public.profiles where id = 'a1111111-4400-1111-1111-111111111111'),
  'a new account is numbered');
select is((select count(distinct participant_no)::int from public.profiles
            where id in ('a1111111-4400-1111-1111-111111111111', 'a2222222-4400-2222-2222-222222222222')), 2,
  'two accounts never share a number');

set local role authenticated;
set local request.jwt.claims = '{"sub":"a1111111-4400-1111-1111-111111111111","role":"authenticated"}';
select throws_ok($$update public.profiles set participant_no = 1$$, '42501', null, 'the number cannot be changed');
reset role;

select * from finish();
rollback;
