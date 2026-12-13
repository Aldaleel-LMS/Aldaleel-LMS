-- A missing translation can be added to an approved question. Text that already
-- exists and the answer key stay locked, so past attempts keep their meaning.
create or replace function private.lock_approved_question()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.status = 'approved' and new.status = 'approved'
     and ((coalesce(trim(old.stem_ar), '') <> '' and new.stem_ar is distinct from old.stem_ar)
       or (coalesce(trim(old.stem_en), '') <> '' and new.stem_en is distinct from old.stem_en)) then
    raise exception 'An approved question cannot be edited' using errcode = 'P0001', hint = 'question_locked';
  end if;
  return new;
end;
$$;

create or replace function private.guard_question_answers()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_qid uuid := coalesce(new.question_id, old.question_id);
  v_status text;
begin
  select status into v_status from public.question_bank where id = v_qid;
  if v_status = 'approved' and tg_op = 'UPDATE' then
    if (new.id, new.question_id, new.is_correct, new.sort_order)
         is not distinct from (old.id, old.question_id, old.is_correct, old.sort_order)
       and (coalesce(trim(old.label_ar), '') = '' or new.label_ar is not distinct from old.label_ar)
       and (coalesce(trim(old.label_en), '') = '' or new.label_en is not distinct from old.label_en) then
      return new;
    end if;
  end if;
  if v_status in ('approved', 'archived') then
    raise exception 'Answers of an approved question cannot change' using errcode = 'P0001', hint = 'question_locked';
  end if;
  if tg_op = 'INSERT' and (select count(*) from public.question_answers where question_id = v_qid) >= 6 then
    raise exception 'A question has at most 6 answers' using errcode = 'P0001', hint = 'too_many_answers';
  end if;
  return coalesce(new, old);
end;
$$;
