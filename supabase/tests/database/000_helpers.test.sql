-- Baseline checks for the helper functions every RLS policy depends on.
begin;
select plan(3);

select has_schema('private', 'private schema exists');
select has_function('private', 'has_role', array['text'], 'has_role() exists');
select has_function('private', 'has_permission', array['text'], 'has_permission() exists');

select * from finish();
rollback;
