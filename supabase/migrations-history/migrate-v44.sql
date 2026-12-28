-- v44: the driver's wording. He rejected «هاخده» and wants «هستلم» everywhere.
create or replace function mawzafin.ride_take(p_token text, p_ride_id text)
returns jsonb language plpgsql security definer set search_path = mawzafin as $$
declare pid uuid; v_owner uuid; v_status text;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  select created_by, status into v_owner, v_status from mawzafin.rides where id = p_ride_id;
  if not found then raise exception 'NO_RIDE'; end if;
  if v_owner = pid then raise exception 'OWN_RIDE'; end if;
  if v_status <> 'open' then raise exception 'ALREADY_TAKEN'; end if;
  update mawzafin.rides
     set driver_id = pid, status = 'taken', taken_at = now()
   where id = p_ride_id and status = 'open';
  if not found then raise exception 'ALREADY_TAKEN'; end if;
  insert into mawzafin.ride_members (ride_id, person_id) values (p_ride_id, pid)
    on conflict do nothing;
  insert into mawzafin.ride_messages (id, ride_id, person_id, author, body)
    values ('rm-' || substr(md5(random()::text), 1, 10), p_ride_id, pid, 'مجهول الهوية',
            'واحد من الجيران استلم المشوار، وهو معاكم في الشات ده.');
  return jsonb_build_object('ok', true);
end $$;
grant execute on function mawzafin.ride_take(text, text) to anon, authenticated;

-- rides already taken by a real driver keep the same sentence in the new wording
update mawzafin.ride_messages
   set body = 'واحد من الجيران استلم المشوار، وهو معاكم في الشات ده.'
 where body = 'واحد من الجيران خد المشوار، وهو معاكم في الشات ده.';
select 'v44 done' as step;
