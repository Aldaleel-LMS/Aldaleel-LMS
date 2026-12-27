-- Sign-up keeps the phone, country and city.
begin;
select plan(3);

insert into auth.users (id, email, raw_user_meta_data) values
  ('f1111111-4900-1111-1111-111111111111', 'sc-one@test.local',
   '{"phone":"+218 91 0000000","country":"Libya","city":"Tripoli"}'),
  ('f2222222-4900-2222-2222-222222222222', 'sc-two@test.local', '{"phone":"not a number"}');

select is((select phone from public.profiles where id = 'f1111111-4900-1111-1111-111111111111'),
  '+218 91 0000000', 'the phone is kept');
select is((select country || ', ' || city from public.profiles where id = 'f1111111-4900-1111-1111-111111111111'),
  'Libya, Tripoli', 'the country and city are kept');
select is((select phone from public.profiles where id = 'f2222222-4900-2222-2222-222222222222'),
  null, 'a phone that is not a number is left out');

select * from finish();
rollback;
