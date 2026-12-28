-- v52: driver mode. «أنا سايق» with a vehicle type, and ride requests pushed to drivers only.
--
-- A person turns the switch on and picks: tuktuk / taxi / car.
-- A new open ride request goes to the drivers who turned it on; when the request names
-- a vehicle type, that type goes first, and if nobody of that type is on, the request
-- still goes to every driver rather than being lost.

create table if not exists mawzafin.drivers (
  person_id uuid primary key references mawzafin.people(id) on delete cascade,
  vehicle text not null default 'any',
  updated_at timestamptz not null default now(),
  constraint drivers_vehicle_check check (vehicle in ('tuktuk', 'taxi', 'car', 'any'))
);
alter table mawzafin.drivers enable row level security;
revoke all on mawzafin.drivers from anon, authenticated;

-- Turn the switch on or off, and set the vehicle at the same time.
create or replace function mawzafin.driver_set(p_token text, p_on boolean, p_vehicle text default 'any')
returns jsonb language plpgsql security definer set search_path = mawzafin as $$
declare pid uuid; v text;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  v := case when p_vehicle in ('tuktuk', 'taxi', 'car') then p_vehicle else 'any' end;
  if coalesce(p_on, false) then
    insert into mawzafin.drivers (person_id, vehicle, updated_at)
      values (pid, v, now())
      on conflict (person_id) do update set vehicle = excluded.vehicle, updated_at = now();
  else
    delete from mawzafin.drivers where person_id = pid;
  end if;
  return jsonb_build_object('ok', true, 'on', coalesce(p_on, false), 'vehicle', v);
end $$;
grant execute on function mawzafin.driver_set(text, boolean, text) to anon, authenticated;

-- What this phone should show when the screen opens.
create or replace function mawzafin.driver_state(p_token text)
returns jsonb language plpgsql security definer set search_path = mawzafin as $$
declare pid uuid; v_vehicle text;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then return jsonb_build_object('ok', false, 'on', false, 'vehicle', 'any'); end if;
  select vehicle into v_vehicle from mawzafin.drivers where person_id = pid;
  return jsonb_build_object('ok', true, 'on', v_vehicle is not null, 'vehicle', coalesce(v_vehicle, 'any'));
end $$;
grant execute on function mawzafin.driver_state(text) to anon, authenticated;

-- Which vehicle a request is about, read from the request text itself.
create or replace function mawzafin.ride_vehicle(p_kind text)
returns text language sql immutable as $$
  select case
    when coalesce(p_kind, '') ~ '(توك|تكتك|تكاتك)' then 'tuktuk'
    when coalesce(p_kind, '') ~ '(تاكسي|تاكسى)' then 'taxi'
    when coalesce(p_kind, '') ~ '(عربي|عربية|عربيات|سيار|ملاكي)' then 'car'
    else null
  end
$$;

-- A new open ride request: the drivers who turned the switch on.
create or replace function mawzafin.push_on_ride() returns trigger
language plpgsql security definer set search_path = mawzafin as $$
declare v_tokens text[]; v_want text;
begin
  if new.status <> 'open' then return new; end if;
  v_want := mawzafin.ride_vehicle(new.kind);

  select array_agg(distinct t.fcm_token) into v_tokens
    from mawzafin.drivers d
    join mawzafin.push_tokens t on t.person_id = d.person_id
   where t.person_id is distinct from new.created_by
     and (v_want is null or d.vehicle = v_want);

  -- nobody of that type is on right now: the request still reaches every driver
  if v_tokens is null and v_want is not null then
    select array_agg(distinct t.fcm_token) into v_tokens
      from mawzafin.drivers d
      join mawzafin.push_tokens t on t.person_id = d.person_id
     where t.person_id is distinct from new.created_by;
  end if;

  perform mawzafin.push_send(
    v_tokens,
    'طلب مشوار جديد: ' || coalesce(new.kind, '') || ' من ' || coalesce(new.from_place, '') || ' لـ ' || coalesce(new.to_place, ''),
    'افتح التطبيق تشوف الطلب وتستلمه',
    'chat');
  return new;
end $$;

select 'v52 done' as step;
