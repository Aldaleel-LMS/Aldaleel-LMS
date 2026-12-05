begin;
select plan(2);

insert into public.contact_requests (name, email, subject, message)
values ('Test Learner', 'dup@example.com', 'interest: PMP', 'Pathway: PMP');
insert into public.contact_requests (name, email, subject, message)
values ('Test Learner', 'DUP@example.com', 'interest: PMP', 'Pathway: PMP');

select is(
  (select count(*)::int from public.contact_requests where lower(email) = 'dup@example.com'),
  1, 'a repeated pathway interest is stored once');

insert into public.contact_requests (name, email, subject, message)
values ('Test Learner', 'dup@example.com', 'interest: CAPM', 'Pathway: CAPM');

select is(
  (select count(*)::int from public.contact_requests where lower(email) = 'dup@example.com'),
  2, 'another pathway is a new request');

select * from finish();
rollback;
