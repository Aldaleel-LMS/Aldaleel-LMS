-- Group type: individual or one organization (course_groups.audience and organization_* fields).
begin;
select plan(6);

insert into public.programs (id, slug, title_ar, title_en, status) values
  ('f1000000-0000-0000-0000-000000000001', 'ga-prog', 'برنامج', 'Program', 'published');
insert into public.courses (id, program_id, slug, title_ar, title_en, status) values
  ('f2000000-0000-0000-0000-000000000001', 'f1000000-0000-0000-0000-000000000001', 'ga-course', 'دورة', 'Course', 'published');

insert into public.course_groups (id, course_id, code, capacity, status) values
  ('f3000000-0000-0000-0000-000000000001', 'f2000000-0000-0000-0000-000000000001', 'GA-1', 10, 'open');
select is((select audience from public.course_groups where id = 'f3000000-0000-0000-0000-000000000001'),
  'individual', 'a new group is individual by default');

select lives_ok($$
  insert into public.course_groups (course_id, code, capacity, status, audience, organization_name, organization_type, organization_email)
  values ('f2000000-0000-0000-0000-000000000001', 'GA-2', 10, 'open', 'organization', 'مصرف', 'bank', 'hr@example.ly')
$$, 'an organization group stores the organization details');

select throws_ok($$
  insert into public.course_groups (course_id, code, capacity, status, audience)
  values ('f2000000-0000-0000-0000-000000000001', 'GA-3', 10, 'open', 'organization')
$$, '23514', null, 'an organization group needs the organization name');

select throws_ok($$
  insert into public.course_groups (course_id, code, capacity, status, audience, organization_name)
  values ('f2000000-0000-0000-0000-000000000001', 'GA-4', 10, 'open', 'individual', 'Org')
$$, '23514', null, 'an individual group has no organization');

select throws_ok($$
  insert into public.course_groups (course_id, code, capacity, status, audience)
  values ('f2000000-0000-0000-0000-000000000001', 'GA-5', 10, 'open', 'company')
$$, '23514', null, 'the type is individual or organization');

select throws_ok($$
  insert into public.course_groups (course_id, code, capacity, status, audience, organization_name, organization_email)
  values ('f2000000-0000-0000-0000-000000000001', 'GA-6', 10, 'open', 'organization', 'Org', 'nope')
$$, '23514', null, 'the contact email must look like an email');

select * from finish();
rollback;
