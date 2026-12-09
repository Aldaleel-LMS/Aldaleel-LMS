-- A group is for individuals (open registration) or for one organization.
-- Existing groups stay "individual". An organization group carries the organization's
-- details on the group itself (name, type, contact email), not a link to another table.
alter table public.course_groups
  add column audience text not null default 'individual'
    constraint course_groups_audience_check check (audience in ('individual', 'organization')),
  add column organization_name text
    constraint course_groups_organization_name_check check (char_length(organization_name) between 1 and 200),
  add column organization_type text
    constraint course_groups_organization_type_check
      check (organization_type in ('government', 'private', 'bank', 'company')),
  add column organization_email text
    constraint course_groups_organization_email_check
      check (organization_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(organization_email) <= 254);

-- An organization group needs the organization's name; an individual group has none of these.
alter table public.course_groups
  add constraint course_groups_audience_fields check (
    (audience = 'organization' and organization_name is not null)
    or (audience = 'individual' and organization_name is null and organization_type is null
        and organization_email is null)
  );

comment on column public.course_groups.audience is 'individual = open to anyone; organization = for one organization.';
comment on column public.course_groups.organization_name is 'Name of the organization of an organization group.';
