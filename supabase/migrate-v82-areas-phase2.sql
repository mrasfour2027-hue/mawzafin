-- v82 (مرحلة ٢ من المناطق): ختم المنطقة على أي صف جديد + اختيار أول مرة
-- كل الجداول اللي فيها عمود area بتاخد منطقة صاحب الصف تلقائيًا وقت الإنشاء،
-- فمفيش أي مسار كتابة قديم (write_rows أو غيره) محتاج تعديل.
-- لو الصف جاي بمنطقة صريحة غير الافتراضية، بنسيبها زي ما هي.

-- اختيار أول مرة: عمود منفصل، عشان area نفسها مش null (افتراضيها حي الموظفين)
alter table mawzafin.people add column if not exists area_chosen_at timestamp with time zone;

create or replace function mawzafin.stamp_area()
returns trigger
language plpgsql
security definer
set search_path to 'mawzafin'
as $function$
declare j jsonb; pid uuid; v_area text;
begin
  j := to_jsonb(NEW);
  if j ? 'created_by' then pid := nullif(j ->> 'created_by', '')::uuid; end if;
  if pid is null and j ? 'person_id' then pid := nullif(j ->> 'person_id', '')::uuid; end if;
  if pid is null and j ? 'driver_id' then pid := nullif(j ->> 'driver_id', '')::uuid; end if;
  if pid is not null then
    select p.area into v_area from mawzafin.people p where p.id = pid;
  end if;
  if v_area is not null and coalesce(NEW.area, 'mawzafin') = 'mawzafin' then
    NEW.area := v_area;
  end if;
  return NEW;
end $function$
;

drop trigger if exists area_stamp on mawzafin.chat_messages;
create trigger area_stamp before insert on mawzafin.chat_messages for each row execute function mawzafin.stamp_area();
drop trigger if exists area_stamp on mawzafin.complaints;
create trigger area_stamp before insert on mawzafin.complaints for each row execute function mawzafin.stamp_area();
drop trigger if exists area_stamp on mawzafin.shops;
create trigger area_stamp before insert on mawzafin.shops for each row execute function mawzafin.stamp_area();
drop trigger if exists area_stamp on mawzafin.rides;
create trigger area_stamp before insert on mawzafin.rides for each row execute function mawzafin.stamp_area();
drop trigger if exists area_stamp on mawzafin.registrations;
create trigger area_stamp before insert on mawzafin.registrations for each row execute function mawzafin.stamp_area();
drop trigger if exists area_stamp on mawzafin.drivers;
create trigger area_stamp before insert on mawzafin.drivers for each row execute function mawzafin.stamp_area();
drop trigger if exists area_stamp on mawzafin.market_ads;
create trigger area_stamp before insert on mawzafin.market_ads for each row execute function mawzafin.stamp_area();
drop trigger if exists area_stamp on mawzafin.market_asks;
create trigger area_stamp before insert on mawzafin.market_asks for each row execute function mawzafin.stamp_area();
drop trigger if exists area_stamp on mawzafin.daily_prices;
create trigger area_stamp before insert on mawzafin.daily_prices for each row execute function mawzafin.stamp_area();
drop trigger if exists area_stamp on mawzafin.suggestions;
create trigger area_stamp before insert on mawzafin.suggestions for each row execute function mawzafin.stamp_area();

-- area_set: بيختم كمان إن الحساب اختار (عشان شاشة الاختيار متظهرش تاني)
create or replace function mawzafin.area_set(p_token text, p_area text)
returns jsonb
language plpgsql
security definer
set search_path to 'mawzafin'
as $function$
declare pid uuid; v_area text;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  select a.id into v_area from mawzafin.areas a where a.id = p_area and a.active;
  if v_area is null then raise exception 'BAD_AREA'; end if;
  update mawzafin.people set area = v_area, area_chosen_at = coalesce(area_chosen_at, now()) where id = pid;
  return jsonb_build_object('ok', true, 'area', v_area, 'chosen', true);
end $function$
;

-- area_get: بيرجع كمان هل الحساب اختار قبل كده ولا لسه
create or replace function mawzafin.area_get(p_token text)
returns jsonb
language plpgsql
security definer
set search_path to 'mawzafin'
as $function$
declare pid uuid; v_area text; v_chosen boolean;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  select coalesce(p.area, 'mawzafin'), (p.area_chosen_at is not null) into v_area, v_chosen
  from mawzafin.people p where p.id = pid;
  return jsonb_build_object(
    'area', coalesce(v_area, 'mawzafin'),
    'chosen', coalesce(v_chosen, false),
    'areas', (select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'label', a.label) order by a.sort), '[]'::jsonb)
              from mawzafin.areas a where a.active)
  );
end $function$
;

grant execute on function mawzafin.area_set(p_token text, p_area text) to anon, authenticated, service_role;
grant execute on function mawzafin.area_get(p_token text) to anon, authenticated, service_role;

-- قرار صاحب التطبيق (2026-12-30): شاشة الاختيار للحسابات الجديدة بس.
-- كل الحسابات الموجودة بتتعلّم إنها اختارت (بتفضل على حي الموظفين)، وأي حساب جديد بيسأل مرة واحدة.
-- اتطبق على الداتابيز: 364 حساب، كلهم بقوا chosen.
update mawzafin.people set area_chosen_at = now() where area_chosen_at is null;
