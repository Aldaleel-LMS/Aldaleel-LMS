-- =============================================================================
-- 0004 · Catalog, articles and public requests (phase 2)
-- Categories, certification tracks, programs, courses, delivery options, prices,
-- modules, lessons and lesson resources; articles; contact, course-interest and
-- quotation requests. Public visitors read only what is published. Lesson bodies
-- and resources stay private (enrolled access arrives with enrollments in phase 4).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- New permission for handling inbound requests
-- -----------------------------------------------------------------------------
insert into public.permissions (code, module, description_ar, description_en) values
  ('leads.manage', 'sales', 'متابعة طلبات التواصل والاهتمام وعروض الأسعار', 'Handle contact, interest and quotation requests');
insert into public.role_permissions (role_code, permission_code) values ('admin', 'leads.manage');

-- -----------------------------------------------------------------------------
-- Categories and certification tracks
-- -----------------------------------------------------------------------------
create table public.program_categories (
  id          uuid primary key default gen_random_uuid(),
  slug        text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 80),
  name_ar     text not null check (char_length(name_ar) between 1 and 120),
  name_en     text not null check (char_length(name_en) between 1 and 120),
  sort_order  integer not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table public.professional_certifications (
  code            text primary key check (code ~ '^[A-Z]+(-[A-Z]+)?$' and char_length(code) <= 20),
  name_ar         text not null check (char_length(name_ar) between 1 and 160),
  name_en         text not null check (char_length(name_en) between 1 and 160),
  description_ar  text check (char_length(description_ar) <= 4000),
  description_en  text check (char_length(description_en) <= 4000),
  sort_order      integer not null default 0,
  is_active       boolean not null default true,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
comment on table public.professional_certifications is
  'Exam tracks the company prepares for. These are PMI credentials; Aldaleel does not issue them.';

-- -----------------------------------------------------------------------------
-- Programs and courses
-- -----------------------------------------------------------------------------
create table public.programs (
  id                  uuid primary key default gen_random_uuid(),
  slug                text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 80),
  category_id         uuid references public.program_categories (id) on delete set null,
  certification_code  text references public.professional_certifications (code) on update cascade on delete set null,
  title_ar            text not null check (char_length(title_ar) between 1 and 200),
  title_en            text not null check (char_length(title_en) between 1 and 200),
  summary_ar          text check (char_length(summary_ar) <= 2000),
  summary_en          text check (char_length(summary_en) <= 2000),
  audience_ar         text check (char_length(audience_ar) <= 2000),
  audience_en         text check (char_length(audience_en) <= 2000),
  level               text check (level in ('beginner', 'intermediate', 'advanced')),
  status              text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  sort_order          integer not null default 0,
  published_at        timestamptz,
  created_by          uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);
create index programs_status_category_idx on public.programs (status, category_id);
create index programs_category_idx on public.programs (category_id);
create index programs_certification_idx on public.programs (certification_code);
create index programs_created_by_idx on public.programs (created_by);

create table public.courses (
  id                uuid primary key default gen_random_uuid(),
  program_id        uuid not null references public.programs (id) on delete restrict,
  slug              text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 80),
  title_ar          text not null check (char_length(title_ar) between 1 and 200),
  title_en          text not null check (char_length(title_en) between 1 and 200),
  description_ar    text check (char_length(description_ar) <= 8000),
  description_en    text check (char_length(description_en) <= 8000),
  objectives_ar     text check (char_length(objectives_ar) <= 8000),
  objectives_en     text check (char_length(objectives_en) <= 8000),
  prerequisites_ar  text check (char_length(prerequisites_ar) <= 4000),
  prerequisites_en  text check (char_length(prerequisites_en) <= 4000),
  duration_hours    numeric(6, 1) check (duration_hours > 0),
  status            text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  sort_order        integer not null default 0,
  published_at      timestamptz,
  created_by        uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);
create index courses_program_status_idx on public.courses (program_id, status);
create index courses_created_by_idx on public.courses (created_by);

create table public.course_delivery_options (
  id          uuid primary key default gen_random_uuid(),
  course_id   uuid not null references public.courses (id) on delete cascade,
  mode        text not null check (mode in ('in_person', 'live_online', 'self_paced', 'blended')),
  notes_ar    text check (char_length(notes_ar) <= 1000),
  notes_en    text check (char_length(notes_en) <= 1000),
  created_at  timestamptz not null default now(),
  unique (course_id, mode)
);

create table public.course_pricing (
  id                  uuid primary key default gen_random_uuid(),
  course_id           uuid not null references public.courses (id) on delete cascade,
  delivery_option_id  uuid references public.course_delivery_options (id) on delete cascade,
  amount_lyd          numeric(12, 2) not null check (amount_lyd >= 0),
  valid_from          date,
  valid_to            date,
  is_published        boolean not null default false,
  approved_by         uuid references public.profiles (id) on delete set null,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  check (valid_to is null or valid_from is null or valid_to >= valid_from)
);
create index course_pricing_course_published_idx on public.course_pricing (course_id, is_published);
create index course_pricing_delivery_idx on public.course_pricing (delivery_option_id);
create index course_pricing_approved_by_idx on public.course_pricing (approved_by);

-- Publishing a price records who approved it; prices are never shown unpublished.
create or replace function private.stamp_price_approval()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.is_published and (tg_op = 'INSERT' or not old.is_published) then
    new.approved_by := (select auth.uid());
  elsif not new.is_published then
    new.approved_by := null;
  end if;
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- Course content
-- -----------------------------------------------------------------------------
create table public.course_modules (
  id          uuid primary key default gen_random_uuid(),
  course_id   uuid not null references public.courses (id) on delete cascade,
  title_ar    text not null check (char_length(title_ar) between 1 and 200),
  title_en    text not null check (char_length(title_en) between 1 and 200),
  sort_order  integer not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (course_id, sort_order) deferrable initially immediate
);

create table public.lessons (
  id               uuid primary key default gen_random_uuid(),
  module_id        uuid not null references public.course_modules (id) on delete cascade,
  title_ar         text not null check (char_length(title_ar) between 1 and 200),
  title_en         text not null check (char_length(title_en) between 1 and 200),
  type             text not null check (type in ('video', 'text', 'file', 'link')),
  body_ar          text check (char_length(body_ar) <= 50000),
  body_en          text check (char_length(body_en) <= 50000),
  video_ref        text check (char_length(video_ref) <= 500),
  duration_min     integer check (duration_min > 0),
  is_free_preview  boolean not null default false,
  sort_order       integer not null default 0,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  unique (module_id, sort_order) deferrable initially immediate
);

create table public.lesson_resources (
  id            uuid primary key default gen_random_uuid(),
  lesson_id     uuid not null references public.lessons (id) on delete cascade,
  title_ar      text not null check (char_length(title_ar) between 1 and 200),
  title_en      text not null check (char_length(title_en) between 1 and 200),
  kind          text not null check (kind in ('file', 'link')),
  storage_path  text check (char_length(storage_path) <= 500),
  url           text check (url ~ '^https://' and char_length(url) <= 1000),
  sort_order    integer not null default 0,
  created_at    timestamptz not null default now(),
  check ((kind = 'file' and storage_path is not null and url is null)
      or (kind = 'link' and url is not null and storage_path is null))
);
create index lesson_resources_lesson_idx on public.lesson_resources (lesson_id);

-- -----------------------------------------------------------------------------
-- Articles (knowledge centre, news)
-- -----------------------------------------------------------------------------
create table public.articles (
  id            uuid primary key default gen_random_uuid(),
  slug          text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 120),
  type          text not null check (type in ('article', 'news', 'knowledge')),
  title_ar      text not null check (char_length(title_ar) between 1 and 200),
  title_en      text not null check (char_length(title_en) between 1 and 200),
  excerpt_ar    text check (char_length(excerpt_ar) <= 1000),
  excerpt_en    text check (char_length(excerpt_en) <= 1000),
  body_ar       text check (char_length(body_ar) <= 100000),
  body_en       text check (char_length(body_en) <= 100000),
  cover_path    text check (char_length(cover_path) <= 500),
  status        text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  published_at  timestamptz,
  author_id     uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index articles_public_idx on public.articles (type, status, published_at desc);
create index articles_author_idx on public.articles (author_id);

-- Stamp published_at the first time something is published.
create or replace function private.stamp_published_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status = 'published' and new.published_at is null then
    new.published_at := now();
  end if;
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- Inbound requests (written by visitors, read by staff)
-- -----------------------------------------------------------------------------
create table public.contact_requests (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(name) between 2 and 120),
  email       text not null check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(email) <= 254),
  phone       text check (phone ~ '^\+?[0-9 ]{7,20}$'),
  subject     text check (char_length(subject) <= 200),
  message     text not null check (char_length(message) between 10 and 5000),
  locale      text not null default 'ar' check (locale in ('ar', 'en')),
  user_id     uuid references public.profiles (id) on delete set null default auth.uid(),
  status      text not null default 'new' check (status in ('new', 'in_progress', 'closed')),
  handled_by  uuid references public.profiles (id) on delete set null,
  handled_at  timestamptz,
  staff_note  text check (char_length(staff_note) <= 2000),
  created_at  timestamptz not null default now()
);
create index contact_requests_status_idx on public.contact_requests (status, created_at desc);
create index contact_requests_email_idx on public.contact_requests (lower(email), created_at desc);
create index contact_requests_user_idx on public.contact_requests (user_id);
create index contact_requests_handled_by_idx on public.contact_requests (handled_by);

create table public.registration_requests (
  id              uuid primary key default gen_random_uuid(),
  course_id       uuid not null references public.courses (id) on delete cascade,
  name            text not null check (char_length(name) between 2 and 120),
  email           text not null check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(email) <= 254),
  phone           text check (phone ~ '^\+?[0-9 ]{7,20}$'),
  preferred_mode  text check (preferred_mode in ('in_person', 'live_online', 'self_paced', 'blended')),
  message         text check (char_length(message) <= 2000),
  locale          text not null default 'ar' check (locale in ('ar', 'en')),
  user_id         uuid references public.profiles (id) on delete set null default auth.uid(),
  status          text not null default 'new' check (status in ('new', 'contacted', 'converted', 'closed')),
  handled_by      uuid references public.profiles (id) on delete set null,
  handled_at      timestamptz,
  staff_note      text check (char_length(staff_note) <= 2000),
  created_at      timestamptz not null default now()
);
create index registration_requests_status_idx on public.registration_requests (status, created_at desc);
create index registration_requests_course_idx on public.registration_requests (course_id);
create index registration_requests_email_idx on public.registration_requests (lower(email), created_at desc);
create index registration_requests_user_idx on public.registration_requests (user_id);
create index registration_requests_handled_by_idx on public.registration_requests (handled_by);

create table public.quotation_requests (
  id                  uuid primary key default gen_random_uuid(),
  organization_name   text not null check (char_length(organization_name) between 2 and 200),
  contact_name        text not null check (char_length(contact_name) between 2 and 120),
  email               text not null check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(email) <= 254),
  phone               text check (phone ~ '^\+?[0-9 ]{7,20}$'),
  course_ids          uuid[] not null default '{}' check (cardinality(course_ids) <= 20),
  participants_count  integer check (participants_count between 1 and 10000),
  message             text check (char_length(message) <= 5000),
  locale              text not null default 'ar' check (locale in ('ar', 'en')),
  user_id             uuid references public.profiles (id) on delete set null default auth.uid(),
  status              text not null default 'new' check (status in ('new', 'quoted', 'won', 'lost', 'closed')),
  quoted_amount_lyd   numeric(12, 2) check (quoted_amount_lyd >= 0),
  handled_by          uuid references public.profiles (id) on delete set null,
  handled_at          timestamptz,
  staff_note          text check (char_length(staff_note) <= 2000),
  created_at          timestamptz not null default now()
);
create index quotation_requests_status_idx on public.quotation_requests (status, created_at desc);
create index quotation_requests_email_idx on public.quotation_requests (lower(email), created_at desc);
create index quotation_requests_user_idx on public.quotation_requests (user_id);
create index quotation_requests_handled_by_idx on public.quotation_requests (handled_by);

-- Basic flood protection: at most 3 requests per email per table every 10 minutes.
-- (The app adds a honeypot field; a CAPTCHA can be added before launch.)
create or replace function private.limit_request_rate()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_recent integer;
begin
  execute format(
    'select count(*) from public.%I where lower(email) = lower($1) and created_at > now() - interval ''10 minutes''',
    tg_table_name
  ) into v_recent using new.email;
  if v_recent >= 3 then
    raise exception 'Too many requests, try again later'
      using errcode = 'P0001', hint = 'rate_limited';
  end if;
  return new;
end;
$$;

-- Staff updates record who handled the request and when.
create or replace function private.stamp_handled()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status is distinct from old.status then
    new.handled_by := (select auth.uid());
    new.handled_at := now();
  end if;
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- Triggers
-- -----------------------------------------------------------------------------
create trigger program_categories_set_updated_at before update on public.program_categories
  for each row execute function private.set_updated_at();
create trigger professional_certifications_set_updated_at before update on public.professional_certifications
  for each row execute function private.set_updated_at();
create trigger programs_set_updated_at before update on public.programs
  for each row execute function private.set_updated_at();
create trigger courses_set_updated_at before update on public.courses
  for each row execute function private.set_updated_at();
create trigger course_pricing_set_updated_at before update on public.course_pricing
  for each row execute function private.set_updated_at();
create trigger course_modules_set_updated_at before update on public.course_modules
  for each row execute function private.set_updated_at();
create trigger lessons_set_updated_at before update on public.lessons
  for each row execute function private.set_updated_at();
create trigger articles_set_updated_at before update on public.articles
  for each row execute function private.set_updated_at();

create trigger programs_stamp_published before insert or update on public.programs
  for each row execute function private.stamp_published_at();
create trigger courses_stamp_published before insert or update on public.courses
  for each row execute function private.stamp_published_at();
create trigger articles_stamp_published before insert or update on public.articles
  for each row execute function private.stamp_published_at();

create trigger course_pricing_stamp_approval before insert or update on public.course_pricing
  for each row execute function private.stamp_price_approval();

create trigger contact_requests_rate before insert on public.contact_requests
  for each row execute function private.limit_request_rate();
create trigger registration_requests_rate before insert on public.registration_requests
  for each row execute function private.limit_request_rate();
create trigger quotation_requests_rate before insert on public.quotation_requests
  for each row execute function private.limit_request_rate();

create trigger contact_requests_handled before update on public.contact_requests
  for each row execute function private.stamp_handled();
create trigger registration_requests_handled before update on public.registration_requests
  for each row execute function private.stamp_handled();
create trigger quotation_requests_handled before update on public.quotation_requests
  for each row execute function private.stamp_handled();

-- Sensitive changes go to the audit log.
create trigger course_pricing_audit after insert or update or delete on public.course_pricing
  for each row execute function private.audit_row('id');
create trigger programs_audit_status after update of status on public.programs
  for each row execute function private.audit_row('id');
create trigger courses_audit_status after update of status on public.courses
  for each row execute function private.audit_row('id');
create trigger articles_audit_status after update of status on public.articles
  for each row execute function private.audit_row('id');
create trigger quotation_requests_audit after update of status, quoted_amount_lyd on public.quotation_requests
  for each row execute function private.audit_row('id');

-- -----------------------------------------------------------------------------
-- Visibility helpers
-- -----------------------------------------------------------------------------
create or replace function private.is_course_public(p_course_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.courses c join public.programs p on p.id = c.program_id
    where c.id = p_course_id and c.status = 'published' and p.status = 'published'
  );
$$;
create or replace function private.is_module_public(p_module_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.is_course_public((select m.course_id from public.course_modules m where m.id = p_module_id));
$$;

revoke all on function private.is_course_public(uuid) from public;
revoke all on function private.is_module_public(uuid) from public;
grant execute on function private.is_module_public(uuid) to anon, authenticated, service_role;
grant execute on function private.is_course_public(uuid) to anon, authenticated, service_role;
-- Policies on public tables call these helpers for visitors too; they return
-- false when there is no signed-in user.
grant usage on schema private to anon;
grant execute on function private.has_permission(text) to anon;
grant execute on function private.has_role(text) to anon;

-- Public course outline: module and lesson titles of a published course, never
-- lesson bodies or resources. Exposed as an RPC so the course page can show the
-- curriculum without opening the lessons table to visitors.
create or replace function public.course_outline(p_course_id uuid)
returns table (
  module_id uuid, module_title_ar text, module_title_en text, module_order integer,
  lesson_id uuid, lesson_title_ar text, lesson_title_en text, lesson_type text,
  duration_min integer, is_free_preview boolean, lesson_order integer
)
language sql
stable
security definer
set search_path = ''
as $$
  select m.id, m.title_ar, m.title_en, m.sort_order,
         l.id, l.title_ar, l.title_en, l.type, l.duration_min, l.is_free_preview, l.sort_order
  from public.course_modules m
  left join public.lessons l on l.module_id = m.id
  where m.course_id = p_course_id
    and private.is_course_public(p_course_id)
  order by m.sort_order, l.sort_order;
$$;
revoke all on function public.course_outline(uuid) from public;
grant execute on function public.course_outline(uuid) to anon, authenticated;

-- =============================================================================
-- Row Level Security
-- =============================================================================
alter table public.program_categories          enable row level security;
alter table public.professional_certifications enable row level security;
alter table public.programs                    enable row level security;
alter table public.courses                     enable row level security;
alter table public.course_delivery_options     enable row level security;
alter table public.course_pricing              enable row level security;
alter table public.course_modules              enable row level security;
alter table public.lessons                     enable row level security;
alter table public.lesson_resources            enable row level security;
alter table public.articles                    enable row level security;
alter table public.contact_requests            enable row level security;
alter table public.registration_requests       enable row level security;
alter table public.quotation_requests          enable row level security;

-- Reference lists: everyone reads, catalog managers write.
create policy "program_categories: public read" on public.program_categories
  for select to anon, authenticated using (true);
create policy "program_categories: managers insert" on public.program_categories
  for insert to authenticated with check ((select private.has_permission('catalog.manage')));
create policy "program_categories: managers update" on public.program_categories
  for update to authenticated
  using ((select private.has_permission('catalog.manage')))
  with check ((select private.has_permission('catalog.manage')));
create policy "program_categories: managers delete" on public.program_categories
  for delete to authenticated using ((select private.has_permission('catalog.manage')));

create policy "certifications: read active or manager" on public.professional_certifications
  for select to anon, authenticated
  using (is_active or (select private.has_permission('catalog.manage')));
create policy "certifications: managers insert" on public.professional_certifications
  for insert to authenticated with check ((select private.has_permission('catalog.manage')));
create policy "certifications: managers update" on public.professional_certifications
  for update to authenticated
  using ((select private.has_permission('catalog.manage')))
  with check ((select private.has_permission('catalog.manage')));
create policy "certifications: managers delete" on public.professional_certifications
  for delete to authenticated using ((select private.has_permission('catalog.manage')));

-- Programs and courses: visitors see published only, managers see all.
create policy "programs: read published or manager" on public.programs
  for select to anon, authenticated
  using (status = 'published' or (select private.has_permission('catalog.manage')));
create policy "programs: managers insert" on public.programs
  for insert to authenticated with check ((select private.has_permission('catalog.manage')));
create policy "programs: managers update" on public.programs
  for update to authenticated
  using ((select private.has_permission('catalog.manage')))
  with check ((select private.has_permission('catalog.manage')));
create policy "programs: managers delete" on public.programs
  for delete to authenticated using ((select private.has_permission('catalog.manage')));

create policy "courses: read public or manager" on public.courses
  for select to anon, authenticated
  using (private.is_course_public(id) or (select private.has_permission('catalog.manage')));
create policy "courses: managers insert" on public.courses
  for insert to authenticated with check ((select private.has_permission('catalog.manage')));
create policy "courses: managers update" on public.courses
  for update to authenticated
  using ((select private.has_permission('catalog.manage')))
  with check ((select private.has_permission('catalog.manage')));
create policy "courses: managers delete" on public.courses
  for delete to authenticated using ((select private.has_permission('catalog.manage')));

create policy "delivery_options: read public or manager" on public.course_delivery_options
  for select to anon, authenticated
  using (private.is_course_public(course_id) or (select private.has_permission('catalog.manage')));
create policy "delivery_options: managers insert" on public.course_delivery_options
  for insert to authenticated with check ((select private.has_permission('catalog.manage')));
create policy "delivery_options: managers update" on public.course_delivery_options
  for update to authenticated
  using ((select private.has_permission('catalog.manage')))
  with check ((select private.has_permission('catalog.manage')));
create policy "delivery_options: managers delete" on public.course_delivery_options
  for delete to authenticated using ((select private.has_permission('catalog.manage')));

-- Prices: only published, currently valid prices of public courses are visible.
create policy "pricing: read published or manager" on public.course_pricing
  for select to anon, authenticated
  using (
    (is_published
     and private.is_course_public(course_id)
     and (valid_from is null or valid_from <= current_date)
     and (valid_to is null or valid_to >= current_date))
    or (select private.has_permission('groups.manage'))
    or (select private.has_permission('catalog.manage'))
  );
create policy "pricing: managers insert" on public.course_pricing
  for insert to authenticated with check ((select private.has_permission('groups.manage')));
create policy "pricing: managers update" on public.course_pricing
  for update to authenticated
  using ((select private.has_permission('groups.manage')))
  with check ((select private.has_permission('groups.manage')));
create policy "pricing: managers delete" on public.course_pricing
  for delete to authenticated using ((select private.has_permission('groups.manage')));

-- Content: managers only for now; visitors get titles through course_outline(),
-- and free-preview lessons of public courses are readable in full.
create policy "modules: managers read" on public.course_modules
  for select to authenticated using ((select private.has_permission('catalog.manage')));
create policy "modules: managers insert" on public.course_modules
  for insert to authenticated with check ((select private.has_permission('catalog.manage')));
create policy "modules: managers update" on public.course_modules
  for update to authenticated
  using ((select private.has_permission('catalog.manage')))
  with check ((select private.has_permission('catalog.manage')));
create policy "modules: managers delete" on public.course_modules
  for delete to authenticated using ((select private.has_permission('catalog.manage')));

create policy "lessons: free preview or manager" on public.lessons
  for select to anon, authenticated
  using (
    (is_free_preview and private.is_module_public(module_id))
    or (select private.has_permission('catalog.manage'))
  );
create policy "lessons: managers insert" on public.lessons
  for insert to authenticated with check ((select private.has_permission('catalog.manage')));
create policy "lessons: managers update" on public.lessons
  for update to authenticated
  using ((select private.has_permission('catalog.manage')))
  with check ((select private.has_permission('catalog.manage')));
create policy "lessons: managers delete" on public.lessons
  for delete to authenticated using ((select private.has_permission('catalog.manage')));

create policy "lesson_resources: managers read" on public.lesson_resources
  for select to authenticated using ((select private.has_permission('catalog.manage')));
create policy "lesson_resources: managers insert" on public.lesson_resources
  for insert to authenticated with check ((select private.has_permission('catalog.manage')));
create policy "lesson_resources: managers update" on public.lesson_resources
  for update to authenticated
  using ((select private.has_permission('catalog.manage')))
  with check ((select private.has_permission('catalog.manage')));
create policy "lesson_resources: managers delete" on public.lesson_resources
  for delete to authenticated using ((select private.has_permission('catalog.manage')));

-- Articles: published and already due, or editors.
create policy "articles: read published or editor" on public.articles
  for select to anon, authenticated
  using ((status = 'published' and published_at <= now())
         or (select private.has_permission('settings.manage')));
create policy "articles: editors insert" on public.articles
  for insert to authenticated with check ((select private.has_permission('settings.manage')));
create policy "articles: editors update" on public.articles
  for update to authenticated
  using ((select private.has_permission('settings.manage')))
  with check ((select private.has_permission('settings.manage')));
create policy "articles: editors delete" on public.articles
  for delete to authenticated using ((select private.has_permission('settings.manage')));

-- Requests: anyone may submit a new one; only staff read and handle them.
create policy "contact_requests: anyone submits" on public.contact_requests
  for insert to anon, authenticated
  with check (status = 'new' and user_id is not distinct from (select auth.uid()));
create policy "contact_requests: staff read" on public.contact_requests
  for select to authenticated using ((select private.has_permission('leads.manage')));
create policy "contact_requests: staff update" on public.contact_requests
  for update to authenticated
  using ((select private.has_permission('leads.manage')))
  with check ((select private.has_permission('leads.manage')));

create policy "registration_requests: anyone submits" on public.registration_requests
  for insert to anon, authenticated
  with check (status = 'new'
              and user_id is not distinct from (select auth.uid())
              and private.is_course_public(course_id));
create policy "registration_requests: staff read" on public.registration_requests
  for select to authenticated using ((select private.has_permission('leads.manage')));
create policy "registration_requests: staff update" on public.registration_requests
  for update to authenticated
  using ((select private.has_permission('leads.manage')))
  with check ((select private.has_permission('leads.manage')));

create policy "quotation_requests: anyone submits" on public.quotation_requests
  for insert to anon, authenticated
  with check (status = 'new' and user_id is not distinct from (select auth.uid()) and quoted_amount_lyd is null);
create policy "quotation_requests: staff read" on public.quotation_requests
  for select to authenticated using ((select private.has_permission('leads.manage')));
create policy "quotation_requests: staff update" on public.quotation_requests
  for update to authenticated
  using ((select private.has_permission('leads.manage')))
  with check ((select private.has_permission('leads.manage')));

-- =============================================================================
-- Privileges (defence in depth on top of RLS)
-- =============================================================================
revoke all on public.program_categories, public.professional_certifications, public.programs,
              public.courses, public.course_delivery_options, public.course_pricing,
              public.course_modules, public.lessons, public.lesson_resources, public.articles,
              public.contact_requests, public.registration_requests, public.quotation_requests
  from anon, authenticated;

grant select on public.program_categories, public.professional_certifications, public.programs,
                public.courses, public.course_delivery_options, public.course_pricing,
                public.lessons, public.articles
  to anon, authenticated;
grant select on public.course_modules, public.lesson_resources to authenticated;
grant insert, update, delete on public.program_categories, public.professional_certifications,
                                public.programs, public.courses, public.course_delivery_options,
                                public.course_pricing, public.course_modules, public.lessons,
                                public.lesson_resources, public.articles
  to authenticated;

-- Visitors may only fill in the public fields of a request.
grant insert (name, email, phone, subject, message, locale) on public.contact_requests to anon, authenticated;
grant insert (course_id, name, email, phone, preferred_mode, message, locale) on public.registration_requests to anon, authenticated;
grant insert (organization_name, contact_name, email, phone, course_ids, participants_count, message, locale)
  on public.quotation_requests to anon, authenticated;
-- Staff change only workflow fields.
grant select on public.contact_requests, public.registration_requests, public.quotation_requests to authenticated;
grant update (status, staff_note) on public.contact_requests, public.registration_requests to authenticated;
grant update (status, staff_note, quoted_amount_lyd) on public.quotation_requests to authenticated;

-- =============================================================================
-- Reference data: the four exam tracks named in the brief (official names only;
-- descriptions are left for the company to write).
-- =============================================================================
insert into public.professional_certifications (code, name_ar, name_en, sort_order) values
  ('PMP',     'محترف إدارة المشاريع',               'Project Management Professional',          1),
  ('CAPM',    'المشارك المعتمد في إدارة المشاريع',  'Certified Associate in Project Management', 2),
  ('PMI-RMP', 'محترف إدارة المخاطر',                'PMI Risk Management Professional',         3),
  ('PMI-ACP', 'الممارس المعتمد في المنهجيات الرشيقة', 'PMI Agile Certified Practitioner',          4);
