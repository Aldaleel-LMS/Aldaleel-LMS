-- Trainer profiles, and publishing course ratings as testimonials.
-- Additive only: existing ratings stay unpublished until the trainee consents.

create table public.trainer_profiles (
  id                uuid primary key default gen_random_uuid(),
  name_ar           text not null check (char_length(name_ar) between 1 and 120),
  name_en           text check (char_length(name_en) <= 120),
  title_ar          text check (char_length(title_ar) <= 200),
  title_en          text check (char_length(title_en) <= 200),
  certifications_ar text check (char_length(certifications_ar) <= 2000),
  certifications_en text check (char_length(certifications_en) <= 2000),
  qualifications_ar text check (char_length(qualifications_ar) <= 2000),
  qualifications_en text check (char_length(qualifications_en) <= 2000),
  experience_ar     text check (char_length(experience_ar) <= 2000),
  experience_en     text check (char_length(experience_en) <= 2000),
  expertise_ar      text check (char_length(expertise_ar) <= 2000),
  expertise_en      text check (char_length(expertise_en) <= 2000),
  photo_url         text check (photo_url ~ '^https://[^[:space:]]+$' and char_length(photo_url) <= 500),
  is_published      boolean not null default false,
  sort_order        integer not null default 0,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);
create trigger trainer_profiles_updated_at before update on public.trainer_profiles
  for each row execute function private.set_updated_at();
create trigger trainer_profiles_audit after insert or update or delete on public.trainer_profiles
  for each row execute function private.audit_row('id');

alter table public.trainer_profiles enable row level security;
create policy "trainer_profiles: read published" on public.trainer_profiles
  for select to anon, authenticated using (is_published);
create policy "trainer_profiles: admin manages" on public.trainer_profiles
  for all to authenticated
  using ((select private.has_role('admin')))
  with check ((select private.has_role('admin')));

revoke all on public.trainer_profiles from anon, authenticated;
grant select on public.trainer_profiles to anon, authenticated;
grant insert, update, delete on public.trainer_profiles to authenticated;

-- ---------------------------------------------------------------- testimonials
alter table public.course_ratings
  add column publish_consent boolean not null default false,
  add column show_name       boolean not null default false,
  add column approved_at     timestamptz;
grant insert (publish_consent, show_name) on public.course_ratings to authenticated;
grant update (publish_consent, show_name) on public.course_ratings to authenticated;

-- Any change to what would be published withdraws the approval.
create or replace function private.reset_testimonial_approval()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (new.rating, new.comment, new.publish_consent, new.show_name)
     is distinct from (old.rating, old.comment, old.publish_consent, old.show_name) then
    new.approved_at := null;
  end if;
  return new;
end;
$$;
revoke all on function private.reset_testimonial_approval() from public;
create trigger course_ratings_reset_approval before update on public.course_ratings
  for each row execute function private.reset_testimonial_approval();

create or replace function public.set_testimonial_approval(p_rating_id uuid, p_approved boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.has_role('admin') then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  update public.course_ratings
     set approved_at = case when p_approved then now() end
   where id = p_rating_id
     and (not p_approved or (publish_consent and btrim(coalesce(comment, '')) <> ''));
  if not found then
    raise exception 'This rating cannot be published' using errcode = 'P0001';
  end if;
end;
$$;
revoke all on function public.set_testimonial_approval(uuid, boolean) from public, anon;
grant execute on function public.set_testimonial_approval(uuid, boolean) to authenticated;

-- The only way visitors see ratings: consented and approved, with no identifiers.
create or replace function public.published_testimonials()
returns table (rating smallint, comment text, name_ar text, name_en text, course_ar text, course_en text)
language sql
stable
security definer
set search_path = ''
as $$
  select r.rating, r.comment,
         case when r.show_name then p.full_name_ar end,
         case when r.show_name then p.full_name_en end,
         c.title_ar, c.title_en
  from public.course_ratings r
  join public.profiles p on p.id = r.user_id
  join public.enrollments e on e.id = r.enrollment_id
  join public.course_groups g on g.id = e.group_id
  join public.courses c on c.id = g.course_id
  where r.publish_consent and r.approved_at is not null and btrim(coalesce(r.comment, '')) <> ''
  order by r.approved_at desc
  limit 12
$$;
revoke all on function public.published_testimonials() from public;
grant execute on function public.published_testimonials() to anon, authenticated;
