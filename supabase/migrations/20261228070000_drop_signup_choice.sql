-- Sign-up no longer asks for a course or a trainer: remove what stored and served that choice.
drop trigger on_auth_user_wanted on auth.users;
drop function private.keep_signup_choice();
drop function public.public_trainers();
alter table public.profiles
  drop column wanted_course_id,
  drop column wanted_trainer_id;
