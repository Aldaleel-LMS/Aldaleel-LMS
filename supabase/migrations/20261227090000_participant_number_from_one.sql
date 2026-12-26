-- Participant numbers start at 1 for the first account and rise in order of registration.
alter table public.profiles alter column participant_no drop identity;

update public.profiles p set participant_no = n.no
  from (select id, row_number() over (order by created_at, id) as no from public.profiles) n
 where n.id = p.id;

alter table public.profiles alter column participant_no add generated always as identity;
select setval(pg_get_serial_sequence('public.profiles', 'participant_no'),
              coalesce((select max(participant_no) from public.profiles), 0) + 1, false);
