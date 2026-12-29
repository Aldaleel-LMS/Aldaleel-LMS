-- Catalog, articles and requests (migration 0004).
begin;

-- This file tests other rules; who may edit content is covered by 530_trainer_only_content.
do $$ declare p record; begin
  for p in select schemaname, tablename, policyname from pg_policies where policyname like '%: trainer only %' loop
    execute format('drop policy %I on %I.%I', p.policyname, p.schemaname, p.tablename);
  end loop;
end $$;
select plan(31);

insert into auth.users (id, email) values
  ('a1111111-1111-1111-1111-111111111111', 'c-admin@test.local'),
  ('a2222222-2222-2222-2222-222222222222', 'c-student@test.local');
insert into public.user_roles (user_id, role_code) values ('a1111111-1111-1111-1111-111111111111', 'admin');

create function pg_temp.as_user(p uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', p, 'role', 'authenticated')::text, true);
end $$;
create function pg_temp.as_anon() returns void language plpgsql as $$
begin
  perform set_config('role', 'anon', true);
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
end $$;
grant execute on all functions in schema pg_temp to anon, authenticated;

-- ---------------------------------------------------------------- admin builds catalog
select pg_temp.as_user('a1111111-1111-1111-1111-111111111111');
insert into public.programs (id, slug, title_ar, title_en, status) values
  ('b0000000-0000-0000-0000-000000000001', 'pmp-prep', 'تحضير', 'Prep', 'published'),
  ('b0000000-0000-0000-0000-000000000002', 'draft-prog', 'مسودة', 'Draft', 'draft');
insert into public.courses (id, program_id, slug, title_ar, title_en, status) values
  ('c0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000001', 'pub-course', 'منشورة', 'Public', 'published'),
  ('c0000000-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-000000000001', 'draft-course', 'مسودة', 'Draft', 'draft'),
  ('c0000000-0000-0000-0000-000000000003', 'b0000000-0000-0000-0000-000000000002', 'orphan-course', 'يتيمة', 'Orphan', 'published');
insert into public.course_pricing (course_id, amount_lyd, is_published) values
  ('c0000000-0000-0000-0000-000000000001', 1500, true),
  ('c0000000-0000-0000-0000-000000000001', 900, false);
insert into public.course_pricing (course_id, amount_lyd, is_published, valid_to) values
  ('c0000000-0000-0000-0000-000000000001', 700, true, current_date - 1);
insert into public.course_modules (id, course_id, title_ar, title_en, sort_order) values
  ('d0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001', 'وحدة', 'Module', 1);
insert into public.lessons (id, module_id, title_ar, title_en, type, body_en, is_free_preview, sort_order) values
  ('e0000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000001', 'مجاني', 'Free', 'text', 'free body', true, 1),
  ('e0000000-0000-0000-0000-000000000002', 'd0000000-0000-0000-0000-000000000001', 'مدفوع', 'Paid', 'text', 'secret body', false, 2);
insert into public.lesson_resources (lesson_id, title_ar, title_en, kind, url) values
  ('e0000000-0000-0000-0000-000000000002', 'ملف', 'File', 'link', 'https://example.com/a.pdf');
insert into public.articles (slug, type, title_ar, title_en, status) values
  ('pub-article', 'news', 'خبر', 'News', 'published'),
  ('draft-article', 'news', 'مسودة', 'Draft', 'draft');

select is((select approved_by from public.course_pricing where amount_lyd = 1500),
  'a1111111-1111-1111-1111-111111111111'::uuid, 'publishing a price records the approver');
select isnt((select published_at from public.programs where slug = 'pmp-prep'), null,
  'publishing a program stamps published_at');
select is((select count(*)::int from public.audit_logs where entity = 'course_pricing'), 3,
  'price changes are audited');

-- ---------------------------------------------------------------- anonymous visitor
select pg_temp.as_anon();
select results_eq($$ select slug from public.programs $$, array['pmp-prep'], 'anon sees only published programs');
select results_eq($$ select slug from public.courses order by slug $$, array['orphan-course', 'pub-course'],
  'anon sees published courses, whatever their program status');
select results_eq($$ select amount_lyd from public.course_pricing $$, array[1500.00::numeric],
  'anon sees only published, currently valid prices');
select throws_ok($$ select 1 from public.course_modules $$, '42501', null, 'anon cannot read modules directly');
select results_eq($$ select title_en from public.lessons $$, array['Free'], 'anon reads only free-preview lessons');
select throws_ok($$ select 1 from public.lesson_resources $$, '42501', null, 'anon has no access to lesson resources');
select results_eq($$ select slug from public.articles $$, array['pub-article'], 'anon sees only published articles');
select is((select count(*)::int from public.course_outline('c0000000-0000-0000-0000-000000000001')), 2,
  'course_outline lists lesson titles of a public course');
select is((select count(*)::int from public.course_outline('c0000000-0000-0000-0000-000000000002')), 0,
  'course_outline returns nothing for a draft course');
select throws_ok($$ insert into public.programs (slug, title_ar, title_en) values ('x', 'x', 'x') $$,
  '42501', null, 'anon cannot create programs');

-- anon submits requests
select lives_ok($$ insert into public.contact_requests (name, email, message) values ('Visitor', 'v@test.ly', 'Hello, I have a question.') $$,
  'anon can submit a contact request');
select throws_ok($$ insert into public.contact_requests (name, email, message, status) values ('V', 'v2@test.ly', 'Hello there friend', 'closed') $$,
  '42501', null, 'anon cannot set the status of a request');
select throws_ok($$ select * from public.contact_requests $$, '42501', null, 'anon cannot read requests');
select lives_ok($$ insert into public.registration_requests (course_id, name, email) values ('c0000000-0000-0000-0000-000000000001', 'Visitor', 'v@test.ly') $$,
  'anon can register interest in a public course');
select throws_ok($$ insert into public.registration_requests (course_id, name, email) values ('c0000000-0000-0000-0000-000000000002', 'Visitor', 'v@test.ly') $$,
  '42501', null, 'interest in a draft course is refused');
select throws_ok($$ insert into public.quotation_requests (organization_name, contact_name, email, quoted_amount_lyd) values ('Org', 'Name', 'o@test.ly', 1) $$,
  '42501', null, 'visitors cannot set a quoted amount');
select lives_ok($$ insert into public.quotation_requests (organization_name, contact_name, email, participants_count) values ('Org', 'Name', 'o@test.ly', 12) $$,
  'anon can request a quotation');
-- flood protection
insert into public.contact_requests (name, email, message) values ('Visitor', 'v@test.ly', 'Second message here.');
insert into public.contact_requests (name, email, message) values ('Visitor', 'V@test.ly', 'Third message here.');
select throws_ok($$ insert into public.contact_requests (name, email, message) values ('Visitor', 'v@test.ly', 'Fourth message here.') $$,
  'P0001', 'Too many requests, try again later', 'a fourth request within 10 minutes is refused');

-- ---------------------------------------------------------------- student
select pg_temp.as_user('a2222222-2222-2222-2222-222222222222');
select results_eq($$ select slug from public.programs $$, array['pmp-prep'], 'a student sees only published programs');
select is_empty($$ select 1 from public.lesson_resources $$, 'a student cannot read resources yet');
select is_empty($$ select 1 from public.contact_requests $$, 'a student cannot read requests');
select throws_ok($$ insert into public.courses (program_id, slug, title_ar, title_en) values ('b0000000-0000-0000-0000-000000000001', 's', 's', 's') $$,
  '42501', null, 'a student cannot create courses');
select lives_ok($$ insert into public.contact_requests (name, email, message) values ('Student', 's@test.ly', 'Signed-in question.') $$,
  'a student can submit a contact request');

-- ---------------------------------------------------------------- admin handles requests
select pg_temp.as_user('a1111111-1111-1111-1111-111111111111');
select is((select user_id from public.contact_requests where email = 's@test.ly'),
  'a2222222-2222-2222-2222-222222222222'::uuid, 'a signed-in request is linked to the account');
update public.quotation_requests set status = 'quoted', quoted_amount_lyd = 12000 where email = 'o@test.ly';
select is((select handled_by from public.quotation_requests where email = 'o@test.ly'),
  'a1111111-1111-1111-1111-111111111111'::uuid, 'status changes record the handler');
select is((select count(*)::int from public.audit_logs where entity = 'quotation_requests'), 1,
  'quotation status changes are audited');
select is((select count(*)::int from public.courses), 3, 'an admin sees every course');
select throws_ok($$ update public.contact_requests set email = 'x@x.ly' $$, '42501', null,
  'staff cannot rewrite what a visitor submitted');

select * from finish();
rollback;
