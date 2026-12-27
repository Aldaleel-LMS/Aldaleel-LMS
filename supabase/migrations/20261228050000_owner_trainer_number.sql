-- The owner account also carries a trainer number when it is a trainer: "Super Admin · TR-003".
-- User numbers are four digits: USR-0001.
create or replace function private.set_member_code(p_user uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  p         record;
  v_staff   boolean;
  v_trainer boolean;
begin
  select user_no, trainer_no, trainee_no into p from public.profiles where id = p_user for update;
  if not found then
    return;
  end if;
  select coalesce(bool_or(role_code in ('admin', 'registrar')), false), coalesce(bool_or(role_code = 'trainer'), false)
    into v_staff, v_trainer
    from public.user_roles where user_id = p_user;

  if p.user_no = 1 or v_staff or v_trainer then
    if p.trainee_no is not null then
      -- A new account is a trainee for a moment before its real type is set: give the number back.
      update private.serial_counters set last_no = last_no - 1 where key = 'USR' and last_no = p.trainee_no;
      p.trainee_no := null;
    end if;
    if v_trainer and (p.user_no = 1 or not v_staff) and p.trainer_no is null then
      insert into private.serial_counters as c (key, last_no) values ('TR', 1)
      on conflict (key) do update set last_no = c.last_no + 1
      returning c.last_no into p.trainer_no;
    end if;
  elsif p.trainee_no is null then
    insert into private.serial_counters as c (key, last_no) values ('USR', 1)
    on conflict (key) do update set last_no = c.last_no + 1
    returning c.last_no into p.trainee_no;
  end if;

  update public.profiles
     set trainer_no = p.trainer_no,
         trainee_no = p.trainee_no,
         member_code = case
           when p.user_no = 1 then 'Super Admin' || case when v_trainer then ' · TR-' || lpad(p.trainer_no::text, 3, '0') else '' end
           when v_staff then 'Admin'
           when v_trainer then 'TR-' || lpad(p.trainer_no::text, 3, '0')
           else 'USR-' || lpad(p.trainee_no::text, greatest(4, length(p.trainee_no::text)), '0')
         end
   where id = p_user;
end;
$$;
do $$
declare
  v_user uuid;
begin
  for v_user in select id from public.profiles order by user_no loop
    perform private.set_member_code(v_user);
  end loop;
end $$;
