#!/usr/bin/env bash
# Last-seat race: two trainees enroll in a one-seat group at the same moment, in
# separate connections. Exactly one must get the seat. Run by test-local.sh
# against the throwaway database (needs PGHOST/PGPORT/PGUSER set).
set -euo pipefail
psql -q -v ON_ERROR_STOP=1 <<'SQL'
insert into auth.users (id, email) values
  ('99999999-0000-0000-0000-000000000001', 'race-admin@test.local'),
  ('99999999-0000-0000-0000-000000000002', 'race-a@test.local'),
  ('99999999-0000-0000-0000-000000000003', 'race-b@test.local');
insert into public.user_roles (user_id, role_code) values ('99999999-0000-0000-0000-000000000001', 'admin');
insert into public.programs (id, slug, title_ar, title_en, status) values
  ('99999999-1000-0000-0000-000000000001', 'race-prog', 'س', 'R', 'published');
insert into public.courses (id, program_id, slug, title_ar, title_en, status) values
  ('99999999-2000-0000-0000-000000000001', '99999999-1000-0000-0000-000000000001', 'race-course', 'س', 'R', 'published');
insert into public.course_groups (id, course_id, code, capacity, status) values
  ('99999999-3000-0000-0000-000000000001', '99999999-2000-0000-0000-000000000001', 'RACE', 1, 'open');
SQL

enroll() { # $1 user, $2 seconds to hold the transaction open
  psql -X -q -t -A <<SQL 2>&1
begin;
select set_config('role', 'authenticated', true);
select set_config('request.jwt.claims', '{"sub":"$1","role":"authenticated"}', true);
select 'enrolled ' || public.enroll_in_group('99999999-3000-0000-0000-000000000001');
select pg_sleep($2);
commit;
SQL
}

enroll 99999999-0000-0000-0000-000000000002 2 >/tmp/race-a.out &
A=$!
sleep 0.5   # A now holds the group lock inside an open transaction
enroll 99999999-0000-0000-0000-000000000003 0 >/tmp/race-b.out &
B=$!
wait $A $B || true

seats=$(psql -X -t -A -c "select count(*) from public.enrollments where group_id = '99999999-3000-0000-0000-000000000001' and status <> 'cancelled'")
if [ "$seats" = "1" ] && grep -q "enrolled" /tmp/race-a.out && grep -q "group is full" /tmp/race-b.out; then
  echo "race test: ok (one seat taken, the second request was refused as full)"
else
  echo "race test: FAILED (enrollments=$seats)"; echo "--- A"; cat /tmp/race-a.out; echo "--- B"; cat /tmp/race-b.out
  exit 1
fi
