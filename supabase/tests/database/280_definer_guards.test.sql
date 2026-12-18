-- SECURITY DEFINER functions in `public` run with their owner's rights and can be called through the
-- API. A function that is callable but has no check of who is calling would bypass row level security.
-- This test fails when a new callable function has no such check, or when a function becomes
-- callable without signing in, until someone has looked at it and (if it is meant to be public)
-- added it to the list below.
begin;
select plan(4);

-- Public by design: the course page, seats left, testimonials, and the two verification pages.
-- Each returns only what its page shows; the verification ones are found by an unguessable code.
create temp table public_by_design(name text primary key) on commit drop;
insert into public_by_design values
  ('course_outline'), ('group_seats_left'), ('published_testimonials'),
  ('verify_certificate'), ('verify_receipt');

create temp table definers on commit drop as
select p.proname as name,
       p.prosrc as body,
       pg_get_function_result(p.oid) as result,
       has_function_privilege('anon', p.oid, 'execute') as anon_exec,
       has_function_privilege('authenticated', p.oid, 'execute') as auth_exec
from pg_proc p
where p.pronamespace = 'public'::regnamespace
  and p.prosecdef;

-- 1. Only the functions in the list above can be called without signing in.
select is_empty(
  $$ select name from definers
     where anon_exec and name not in (select name from public_by_design) $$,
  'no SECURITY DEFINER function is callable without signing in, except the public ones'
);

-- 2. Every other callable function checks who is calling: the signed-in user (auth.uid) or a
--    permission, role, organisation or ownership helper in the private schema.
select is_empty(
  $$ select name from definers
     where (anon_exec or auth_exec)
       and name not in (select name from public_by_design)
       and body !~* '(auth\.uid\(\)|private\.(has_permission|has_role|manages_org|is_[a-z_]+|can_[a-z_]+))' $$,
  'every callable SECURITY DEFINER function checks who is calling'
);

-- 3. The public functions return no contact details or account identifiers.
select is_empty(
  $$ select name from definers
     where name in (select name from public_by_design)
       and result ~* '(email|phone|user_id|national|passport|address|enrollment_id|payment_id)' $$,
  'public functions return no contact details or account ids'
);

-- 4. Every function in the list still exists, so a rename cannot leave a stale entry that hides a new one.
select is_empty(
  $$ select name from public_by_design where name not in (select name from definers) $$,
  'every public-by-design function exists'
);

select * from finish();
rollback;
