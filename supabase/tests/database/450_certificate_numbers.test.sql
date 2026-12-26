-- The company's certificate serial: given at issue, kept, never reused; replacements are linked.
begin;
select plan(8);

insert into auth.users (id, email) values
  ('d1111111-4500-1111-1111-111111111111', 'cn-admin@test.local'),
  ('d2222222-4500-2222-2222-222222222222', 'cn-trainee@test.local');
insert into public.user_roles (user_id, role_code) values ('d1111111-4500-1111-1111-111111111111', 'admin');
update public.profiles set full_name_en = 'Cert Trainee' where id = 'd2222222-4500-2222-2222-222222222222';
insert into public.programs (id, slug, title_ar, title_en, status) values
  ('d3000000-4500-0000-0000-000000000001', 'cn-prog', 'برنامج', 'Program', 'published');
insert into public.courses (id, program_id, slug, title_ar, title_en, status, code) values
  ('d4000000-4500-0000-0000-000000000001', 'd3000000-4500-0000-0000-000000000001', 'cn-one', 'أ', 'One', 'published', 'QQB');
insert into public.course_groups (id, course_id, code, capacity, status) values
  ('d5000000-4500-0000-0000-000000000001', 'd4000000-4500-0000-0000-000000000001', 'CN-G1', 10, 'open');
insert into public.enrollments (id, user_id, group_id, status) values
  ('d6000000-4500-0000-0000-000000000001', 'd2222222-4500-2222-2222-222222222222', 'd5000000-4500-0000-0000-000000000001', 'confirmed');

set local role authenticated;
set local request.jwt.claims = '{"sub":"d1111111-4500-1111-1111-111111111111","role":"authenticated"}';
select public.issue_certificate('d6000000-4500-0000-0000-000000000001', 'attendance');
select is((select cert_no from public.issued_certificates), 'DR-QQB-000001', 'the serial holds the company and course');
select is((select holder_name_en from public.verify_certificate('dr-qqb-000001')), 'Cert Trainee', 'the serial verifies');

select lives_ok($$select public.replace_certificate((select id from public.issued_certificates), 'Name corrected', 'Cert Trainee Two')$$,
  'a certificate is replaced');
select is((select cert_no from public.issued_certificates where revoked_at is null), 'DR-QQB-000002', 'the replacement has a new number');
select is((select replaced_by from public.verify_certificate('DR-QQB-000001')), 'DR-QQB-000002', 'the old one points to the new one');
select isnt((select revoked_at from public.verify_certificate('DR-QQB-000001')), null, 'the old one is no longer valid');

reset role;
update public.issued_certificates set cert_no = 'DR-QQB-999999' where revoked_at is null;
select is((select cert_no from public.issued_certificates where revoked_at is null), 'DR-QQB-000002', 'a serial cannot be edited');

set local role authenticated;
set local request.jwt.claims = '{"sub":"d2222222-4500-2222-2222-222222222222","role":"authenticated"}';
select throws_ok($$select public.replace_certificate(gen_random_uuid(), 'x', 'y')$$, '42501', null, 'a trainee cannot replace one');

select * from finish();
rollback;
