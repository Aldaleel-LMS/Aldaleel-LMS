begin;
select plan(1);
select is(
  (select count(*) from information_schema.role_table_grants
    where table_schema = 'public'
      and grantee in ('anon', 'authenticated')
      and privilege_type in ('TRUNCATE', 'TRIGGER', 'REFERENCES')),
  0::bigint,
  'API roles hold no TRUNCATE, TRIGGER or REFERENCES on public tables');
select * from finish();
rollback;
