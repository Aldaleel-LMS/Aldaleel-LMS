-- One manager does both registration and collection: the separate collection role goes.
insert into public.user_roles (user_id, role_code)
  select user_id, 'registrar' from public.user_roles where role_code = 'collector'
  on conflict do nothing;
delete from public.user_roles where role_code = 'collector';
delete from public.role_permissions where role_code = 'collector';
delete from public.roles where code = 'collector';
alter table public.roles drop constraint roles_code_check;
alter table public.roles add constraint roles_code_check
  check (code in ('student', 'trainer', 'org_admin', 'admin', 'registrar'));

update public.roles set name_ar = 'مدير التسجيل والتحصيل', name_en = 'Registration and collection manager'
 where code = 'registrar';
insert into public.role_permissions (role_code, permission_code) values ('registrar', 'payments.record')
  on conflict do nothing;
