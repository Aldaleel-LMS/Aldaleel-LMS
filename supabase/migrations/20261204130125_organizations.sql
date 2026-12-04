-- =============================================================================
-- 0012 · Organizations portal (phase 8)
--
-- Rules:
--   * Staff with organizations.manage create organizations and their employee
--     lists (by hand or CSV). Organization managers only read their own
--     organization; they never see another organization's data, individual
--     question scores or any payment data.
--   * An employee row links to an account only once that account's email is
--     confirmed and matches (case-insensitive), so nobody can claim to be an
--     employee by signing up with someone else's address.
--   * Employers see only training their organization sponsored: enrollments
--     carry organization_id, set by staff for a linked employee.
--   * Nothing is seeded.
-- =============================================================================

create table public.organizations (
  id             uuid primary key default gen_random_uuid(),
  name_ar        text not null check (char_length(name_ar) between 1 and 200),
  name_en        text not null check (char_length(name_en) between 1 and 200),
  type           text not null check (type in ('government', 'private', 'bank', 'company')),
  contact_email  text check (contact_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(contact_email) <= 254),
  status         text not null default 'active' check (status in ('active', 'inactive')),
  created_by     uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index organizations_created_by_idx on public.organizations (created_by);

create table public.organization_members (
  id               uuid primary key default gen_random_uuid(),
  organization_id  uuid not null references public.organizations (id) on delete cascade,
  user_id          uuid references public.profiles (id) on delete set null,
  employee_name    text not null check (char_length(employee_name) between 1 and 200),
  employee_email   text not null check (employee_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(employee_email) <= 254),
  employee_no      text check (char_length(employee_no) <= 60),
  is_manager       boolean not null default false,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
alter table public.organization_members
  add constraint organization_members_org_email_key unique (organization_id, employee_email);
create index organization_members_user_idx on public.organization_members (user_id);

alter table public.enrollments
  add column organization_id uuid references public.organizations (id) on delete set null;
create index enrollments_organization_idx on public.enrollments (organization_id);

insert into public.role_permissions (role_code, permission_code) values
  ('org_admin', 'organizations.view_own')
on conflict do nothing;

-- -----------------------------------------------------------------------------
-- Helpers
-- -----------------------------------------------------------------------------
create or replace function private.manages_org(p_org_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.has_permission('organizations.manage') or (
    private.has_permission('organizations.view_own') and exists (
      select 1 from public.organization_members m
      join public.organizations o on o.id = m.organization_id
      where m.organization_id = p_org_id and m.user_id = (select auth.uid())
        and m.is_manager and o.status = 'active'));
$$;
revoke all on function private.manages_org(uuid) from public;
grant execute on function private.manages_org(uuid) to authenticated, service_role;

-- The confirmed account (if any) that owns an email address.
create or replace function private.confirmed_user_by_email(p_email text)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select u.id from auth.users u
  where lower(u.email) = lower(btrim(p_email)) and u.email_confirmed_at is not null
  limit 1;
$$;
revoke all on function private.confirmed_user_by_email(text) from public;

-- -----------------------------------------------------------------------------
-- Triggers
-- -----------------------------------------------------------------------------
create trigger organizations_set_updated_at before update on public.organizations
  for each row execute function private.set_updated_at();
create trigger organizations_audit after insert or update or delete on public.organizations
  for each row execute function private.audit_row('id');

-- Normalise the email and link the employee to a confirmed account.
create or replace function private.prepare_org_member()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.employee_email := lower(btrim(new.employee_email));
  new.employee_name := btrim(new.employee_name);
  if tg_op = 'INSERT' or new.employee_email <> old.employee_email then
    new.user_id := private.confirmed_user_by_email(new.employee_email);
  end if;
  if tg_op = 'UPDATE' then
    new.created_at := old.created_at;
    if new.organization_id <> old.organization_id then
      raise exception 'An employee cannot move to another organization' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;
revoke all on function private.prepare_org_member() from public;

-- A linked manager gets the organization manager role (staff can still remove it).
create or replace function private.grant_org_manager_role()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.is_manager and new.user_id is not null then
    insert into public.user_roles (user_id, role_code, granted_by)
    values (new.user_id, 'org_admin', (select auth.uid()))
    on conflict do nothing;
  end if;
  return null;
end;
$$;
revoke all on function private.grant_org_manager_role() from public;

create trigger organization_members_prepare before insert or update on public.organization_members
  for each row execute function private.prepare_org_member();
create trigger organization_members_set_updated_at before update on public.organization_members
  for each row execute function private.set_updated_at();
create trigger organization_members_grant_role after insert or update on public.organization_members
  for each row execute function private.grant_org_manager_role();
create trigger organization_members_audit after insert or update or delete on public.organization_members
  for each row execute function private.audit_row('id');

-- When an account's email is confirmed, link the matching employee rows.
create or replace function private.link_org_members()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.email_confirmed_at is not null and new.email is not null then
    update public.organization_members m
       set user_id = new.id
     where m.user_id is null and m.employee_email = lower(btrim(new.email));
  end if;
  return null;
end;
$$;
revoke all on function private.link_org_members() from public;

-- Named to fire after on_auth_user_created, which creates the profile.
create trigger on_auth_user_link_org
  after insert or update of email_confirmed_at, email on auth.users
  for each row execute function private.link_org_members();

-- An enrollment can be sponsored only by an organization the trainee belongs to.
create or replace function private.check_enrollment_org()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.organization_id is not null
     and (tg_op = 'INSERT' or new.organization_id is distinct from old.organization_id)
     and not exists (select 1 from public.organization_members m
                     where m.organization_id = new.organization_id and m.user_id = new.user_id) then
    raise exception 'The trainee is not a linked employee of this organization'
      using errcode = 'P0001', hint = 'not_org_member';
  end if;
  return new;
end;
$$;
revoke all on function private.check_enrollment_org() from public;

create trigger enrollments_check_org before insert or update of organization_id on public.enrollments
  for each row execute function private.check_enrollment_org();

-- -----------------------------------------------------------------------------
-- Row level security
-- -----------------------------------------------------------------------------
alter table public.organizations        enable row level security;
alter table public.organization_members enable row level security;

create policy "organizations: read" on public.organizations
  for select to authenticated using (private.manages_org(id));
create policy "organizations: managers insert" on public.organizations
  for insert to authenticated with check ((select private.has_permission('organizations.manage')));
create policy "organizations: managers update" on public.organizations
  for update to authenticated
  using ((select private.has_permission('organizations.manage')))
  with check ((select private.has_permission('organizations.manage')));
create policy "organizations: managers delete" on public.organizations
  for delete to authenticated using ((select private.has_permission('organizations.manage')));

create policy "organization_members: read" on public.organization_members
  for select to authenticated
  using (user_id = (select auth.uid()) or private.manages_org(organization_id));
create policy "organization_members: managers insert" on public.organization_members
  for insert to authenticated with check ((select private.has_permission('organizations.manage')));
create policy "organization_members: managers update" on public.organization_members
  for update to authenticated
  using ((select private.has_permission('organizations.manage')))
  with check ((select private.has_permission('organizations.manage')));
create policy "organization_members: managers delete" on public.organization_members
  for delete to authenticated using ((select private.has_permission('organizations.manage')));

revoke all on public.organizations, public.organization_members from anon, authenticated;
grant select, insert, update, delete on public.organizations, public.organization_members to authenticated;

-- -----------------------------------------------------------------------------
-- Organization read models (no payment data, no per-question scores)
-- -----------------------------------------------------------------------------

-- Organizations the caller manages (all of them for staff).
create or replace function public.my_organizations()
returns table (id uuid, name_ar text, name_en text, type text, status text)
language sql
stable
security definer
set search_path = ''
as $$
  select o.id, o.name_ar, o.name_en, o.type, o.status
  from public.organizations o
  where private.manages_org(o.id)
  order by o.name_en;
$$;

-- One row per employee and sponsored enrollment (enrollment columns are null
-- for employees without one).
create or replace function public.org_employee_progress(p_org_id uuid)
returns table (
  member_id uuid, employee_name text, employee_email text, employee_no text,
  registered boolean, is_manager boolean,
  enrollment_id uuid, enrollment_status text, course_id uuid, course_title_ar text, course_title_en text,
  group_code text, starts_on date, ends_on date,
  lessons_done integer, lessons_total integer,
  present integer, late integer, absent integer, excused integer,
  exams_taken integer, exams_passed integer, certificates integer
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.manages_org(p_org_id) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  return query
  select m.id, m.employee_name, m.employee_email, m.employee_no, m.user_id is not null, m.is_manager,
         e.id, e.status, c.id, c.title_ar, c.title_en, g.code, g.starts_on, g.ends_on,
         case when e.id is null then null else
           (select count(*)::int from public.lesson_progress lp
              join public.lessons l on l.id = lp.lesson_id
              join public.course_modules cm on cm.id = l.module_id
             where lp.user_id = e.user_id and cm.course_id = c.id and lp.completed_at is not null) end,
         case when e.id is null then null else
           (select count(*)::int from public.lessons l join public.course_modules cm on cm.id = l.module_id
             where cm.course_id = c.id) end,
         case when e.id is null then null else
           (select count(*)::int from public.attendance a where a.enrollment_id = e.id and a.status = 'present') end,
         case when e.id is null then null else
           (select count(*)::int from public.attendance a where a.enrollment_id = e.id and a.status = 'late') end,
         case when e.id is null then null else
           (select count(*)::int from public.attendance a where a.enrollment_id = e.id and a.status = 'absent') end,
         case when e.id is null then null else
           (select count(*)::int from public.attendance a where a.enrollment_id = e.id and a.status = 'excused') end,
         case when e.id is null then null else
           (select count(distinct t.exam_id)::int from public.exam_attempts t join public.exams x on x.id = t.exam_id
             where t.user_id = e.user_id and t.status = 'submitted' and x.course_id = c.id
               and (x.group_id is null or x.group_id = g.id)) end,
         case when e.id is null then null else
           (select count(distinct t.exam_id)::int from public.exam_attempts t join public.exams x on x.id = t.exam_id
             where t.user_id = e.user_id and t.passed and x.course_id = c.id
               and (x.group_id is null or x.group_id = g.id)) end,
         case when e.id is null then null else
           (select count(*)::int from public.issued_certificates ic
             where ic.enrollment_id = e.id and ic.revoked_at is null) end
  from public.organization_members m
  left join public.enrollments e
    on e.user_id = m.user_id and e.organization_id = m.organization_id and e.status <> 'cancelled'
  left join public.course_groups g on g.id = e.group_id
  left join public.courses c on c.id = g.course_id
  where m.organization_id = p_org_id
  order by m.employee_name, g.starts_on nulls last;
end;
$$;

revoke all on function public.my_organizations(), public.org_employee_progress(uuid) from public;
grant execute on function public.my_organizations(), public.org_employee_progress(uuid) to authenticated;
