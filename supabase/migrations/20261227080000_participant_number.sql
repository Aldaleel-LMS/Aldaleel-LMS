-- Every account gets a participant number, shown before the name. The database gives it.
alter table public.profiles add column participant_no integer;

update public.profiles p set participant_no = n.no
  from (select id, 1000 + row_number() over (order by created_at, id) as no from public.profiles) n
 where n.id = p.id;

alter table public.profiles alter column participant_no set not null;
alter table public.profiles add constraint profiles_participant_no_key unique (participant_no);
alter table public.profiles alter column participant_no add generated always as identity;
select setval(pg_get_serial_sequence('public.profiles', 'participant_no'),
              greatest((select max(participant_no) from public.profiles), 1000));

drop function public.collection_list();
create or replace function public.collection_list()
returns table (
  enrollment_id uuid, subscribed_on date, status text,
  trainee_ar text, trainee_en text, phone text,
  course_ar text, course_en text, trainer text,
  fee numeric, paid numeric, receipt_id uuid, receipt_no text, first_part numeric, trainee_no integer
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not (private.has_permission('payments.record') or private.has_permission('registrations.manage')) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  return query
  select e.id, e.subscribed_on, e.status,
         private.person_name(e.user_id, 'ar'), private.person_name(e.user_id, 'en'), p.phone,
         c.title_ar, c.title_en, private.person_name(e.trainer_id, 'ar'),
         e.amount_due_lyd,
         coalesce((select sum(y.amount_lyd) from public.payments y
                   where y.enrollment_id = e.id and y.status = 'approved'), 0),
         r.id, r.receipt_no, round(e.amount_due_lyd * c.first_payment_percent / 100.0, 2), p.participant_no
  from public.enrollments e
  join public.profiles p on p.id = e.user_id
  join public.course_groups g on g.id = e.group_id
  join public.courses c on c.id = g.course_id
  left join lateral (
    select x.id, x.receipt_no from public.payment_receipts x
    where x.enrollment_id = e.id and x.status = 'valid'
    order by x.issued_at desc, x.receipt_no desc limit 1
  ) r on true
  where e.status <> 'cancelled' and e.amount_due_lyd is not null
  order by e.subscribed_on desc, e.created_at desc
  limit 500;
end;
$$;

revoke all on function public.collection_list() from public, anon;
grant execute on function public.collection_list() to authenticated;
