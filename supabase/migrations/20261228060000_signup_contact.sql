-- Sign-up asks for the phone, country and city.
alter table public.profiles
  add column country text check (char_length(country) <= 80),
  add column city text check (char_length(city) <= 80);

create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_locale text := coalesce(new.raw_user_meta_data ->> 'locale', 'ar');
begin
  if v_locale not in ('ar', 'en') then
    v_locale := 'ar';
  end if;

  insert into public.profiles (id, full_name_ar, full_name_en, locale, phone, country, city)
  values (
    new.id,
    nullif(left(new.raw_user_meta_data ->> 'full_name_ar', 120), ''),
    nullif(left(new.raw_user_meta_data ->> 'full_name_en', 120), ''),
    v_locale,
    case when new.raw_user_meta_data ->> 'phone' ~ '^\+?[0-9 ]{7,20}$' then new.raw_user_meta_data ->> 'phone' end,
    nullif(left(trim(new.raw_user_meta_data ->> 'country'), 80), ''),
    nullif(left(trim(new.raw_user_meta_data ->> 'city'), 80), '')
  );

  insert into public.user_roles (user_id, role_code) values (new.id, 'student');
  return new;
end;
$$;
