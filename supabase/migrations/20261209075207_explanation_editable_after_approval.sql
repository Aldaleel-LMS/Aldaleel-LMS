-- Explanations (the "why" shown after an attempt) can be written or corrected
-- after a question is approved. The stem and the answer key stay locked, so
-- past attempts keep their meaning; an explanation never changes a score.
create or replace function private.lock_approved_question()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.status = 'approved' and new.status = 'approved'
     and (new.stem_ar, new.stem_en) is distinct from (old.stem_ar, old.stem_en) then
    raise exception 'An approved question cannot be edited' using errcode = 'P0001', hint = 'question_locked';
  end if;
  return new;
end;
$$;
