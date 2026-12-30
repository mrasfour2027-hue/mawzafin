-- v84: فصل كامل لمنطقة «خدمات الجيران» (nb_*) + قائمة التقييم الموثّق + المشاوير المفتوحة
-- كل جدول nb_* أخد عمود area (النظام الافتراضي 'mawzafin' للبيانات القديمة)،
-- والكتابة بتتختم بمنطقة صاحب الجلسة، والقراءة بتفلتر بمنطقة صاحب الجلسة،
-- وصاحب التطبيق يقدر يشوف منطقة معينة بـ p_area (owner من غير p_area يشوف الكل).

-- 1) عمود area على كل جداول nb_*
alter table mawzafin.nb_alerts add column if not exists area text not null default 'mawzafin';
alter table mawzafin.nb_groups add column if not exists area text not null default 'mawzafin';
alter table mawzafin.nb_group_joins add column if not exists area text not null default 'mawzafin';
alter table mawzafin.nb_trips add column if not exists area text not null default 'mawzafin';
alter table mawzafin.nb_trip_joins add column if not exists area text not null default 'mawzafin';
alter table mawzafin.nb_offers add column if not exists area text not null default 'mawzafin';
alter table mawzafin.nb_queue add column if not exists area text not null default 'mawzafin';
alter table mawzafin.nb_jobs add column if not exists area text not null default 'mawzafin';
alter table mawzafin.nb_lost add column if not exists area text not null default 'mawzafin';
alter table mawzafin.nb_events add column if not exists area text not null default 'mawzafin';
alter table mawzafin.nb_care add column if not exists area text not null default 'mawzafin';
alter table mawzafin.nb_care_helps add column if not exists area text not null default 'mawzafin';
alter table mawzafin.nb_comments add column if not exists area text not null default 'mawzafin';
alter table mawzafin.nb_review_confirm add column if not exists area text not null default 'mawzafin';

-- 2) تعبئة الصفوف القديمة من الجداول الأب (البيانات الحالية كلها منطقة الموظفين)
update mawzafin.nb_group_joins j set area = g.area from mawzafin.nb_groups g where g.id = j.order_id and j.area <> g.area;
update mawzafin.nb_trip_joins j set area = t.area from mawzafin.nb_trips t where t.id = j.trip_id and j.area <> t.area;
update mawzafin.nb_care_helps h set area = c.area from mawzafin.nb_care c where c.id = h.request_id and h.area <> c.area;
update mawzafin.nb_review_confirm rc set area = s.area from mawzafin.shops s where s.id = rc.shop_id and rc.area <> s.area;
update mawzafin.nb_comments c set area = coalesce(
  case c.kind
    when 'alert' then (select a.area from mawzafin.nb_alerts a where a.id = c.item_id)
    when 'group' then (select g.area from mawzafin.nb_groups g where g.id = c.item_id)
    when 'trip' then (select t.area from mawzafin.nb_trips t where t.id = c.item_id)
    when 'offer' then (select o.area from mawzafin.nb_offers o where o.id = c.item_id)
    when 'queue' then (select q.area from mawzafin.nb_queue q where q.id = c.item_id)
    when 'job' then (select j.area from mawzafin.nb_jobs j where j.id = c.item_id)
    when 'lost' then (select l.area from mawzafin.nb_lost l where l.id = c.item_id)
    when 'event' then (select e.area from mawzafin.nb_events e where e.id = c.item_id)
    when 'care' then (select ca.area from mawzafin.nb_care ca where ca.id = c.item_id)
  end, c.area)
where true;

-- 3) فهارس على area
create index if not exists nb_alerts_area_idx on mawzafin.nb_alerts(area);
create index if not exists nb_groups_area_idx on mawzafin.nb_groups(area);
create index if not exists nb_trips_area_idx on mawzafin.nb_trips(area);
create index if not exists nb_offers_area_idx on mawzafin.nb_offers(area);
create index if not exists nb_queue_area_idx on mawzafin.nb_queue(area);
create index if not exists nb_jobs_area_idx on mawzafin.nb_jobs(area);
create index if not exists nb_lost_area_idx on mawzafin.nb_lost(area);
create index if not exists nb_events_area_idx on mawzafin.nb_events(area);
create index if not exists nb_care_area_idx on mawzafin.nb_care(area);
create index if not exists nb_comments_area_idx on mawzafin.nb_comments(area);

-- 4) stamp_area ياخد customer_person كمان (لجدول nb_review_confirm)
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
  if pid is null and j ? 'customer_person' then pid := nullif(j ->> 'customer_person', '')::uuid; end if;
  if pid is not null then
    select p.area into v_area from mawzafin.people p where p.id = pid;
  end if;
  if v_area is not null and coalesce(NEW.area, 'mawzafin') = 'mawzafin' then
    NEW.area := v_area;
  end if;
  return NEW;
end $function$;

-- 5) trigger الختم على كل جداول nb_*
do $$
declare t text;
begin
  foreach t in array array['nb_alerts','nb_groups','nb_group_joins','nb_trips','nb_trip_joins','nb_offers','nb_queue','nb_jobs','nb_lost','nb_events','nb_care','nb_care_helps','nb_comments','nb_review_confirm']
  loop
    execute format('drop trigger if exists area_stamp on mawzafin.%I', t);
    execute format('create trigger area_stamp before insert on mawzafin.%I for each row execute function mawzafin.stamp_area()', t);
  end loop;
end $$;

-- 6) nb_post: الكتابة تتختم بمنطقة صاحب الجلسة
create or replace function mawzafin.nb_post(p_token text, p_kind text, p_id text, p_data jsonb)
returns jsonb
language plpgsql
security definer
set search_path to 'mawzafin', 'extensions'
as $function$
declare
  pid uuid;
  v_area text;
  v_id text;
  v_kind text;
  d jsonb;
  v_num integer;
  v_amt numeric;
  v_photo text;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  v_area := mawzafin._area_of(pid);
  v_kind := btrim(coalesce(p_kind, ''));
  d := coalesce(p_data, '{}'::jsonb);
  v_photo := nullif(left(btrim(coalesce(d->>'photo', '')), 200), '');
  v_id := left(btrim(coalesce(p_id, '')), 64);
  if v_id = '' then v_id := 'nb-' || replace(gen_random_uuid()::text, '-', ''); end if;

  if v_kind = 'alert' then
    insert into mawzafin.nb_alerts (id, person_id, kind, note, photo, area)
    values (v_id, pid, mawzafin._nb_txt(d->>'kind', 20, 'other'), mawzafin._nb_txt(d->>'note', 300, ''), v_photo, v_area)
    on conflict (id) do nothing;

  elsif v_kind = 'group' then
    if mawzafin._nb_txt(d->>'shop', 120, '') = '' then raise exception 'NEED_SHOP'; end if;
    v_num := case when (coalesce(d->>'people', '')) ~ '^[0-9]{1,3}$' then (d->>'people')::integer else 2 end;
    v_num := greatest(2, least(v_num, 500));
    v_amt := case when (coalesce(d->>'amount', '')) ~ '^[0-9]{1,9}(\.[0-9]{1,2})?$' then (d->>'amount')::numeric else null end;
    insert into mawzafin.nb_groups (id, person_id, shop_name, items, target_people, target_amount, note, photo, area)
    values (v_id, pid, mawzafin._nb_txt(d->>'shop', 120, ''), mawzafin._nb_txt(d->>'items', 300, ''),
            v_num, v_amt, mawzafin._nb_txt(d->>'note', 200, ''), v_photo, v_area)
    on conflict (id) do nothing;

  elsif v_kind = 'trip' then
    if mawzafin._nb_txt(d->>'from', 80, '') = '' or mawzafin._nb_txt(d->>'to', 80, '') = '' then raise exception 'NEED_ROUTE'; end if;
    v_num := case when (coalesce(d->>'seats', '')) ~ '^[0-9]{1,2}$' then (d->>'seats')::integer else 1 end;
    v_num := greatest(1, least(v_num, 20));
    insert into mawzafin.nb_trips (id, person_id, from_place, to_place, when_text, seats, note, contact, photo, area)
    values (v_id, pid, mawzafin._nb_txt(d->>'from', 80, ''), mawzafin._nb_txt(d->>'to', 80, ''),
            mawzafin._nb_txt(d->>'when', 80, ''), v_num, mawzafin._nb_txt(d->>'note', 200, ''),
            mawzafin._nb_txt(d->>'contact', 80, ''), v_photo, v_area)
    on conflict (id) do nothing;

  elsif v_kind = 'offer' then
    if mawzafin._nb_txt(d->>'craft', 60, '') = '' then raise exception 'NEED_CRAFT'; end if;
    insert into mawzafin.nb_offers (id, person_id, craft, title, price, note, phone, photo, area)
    values (v_id, pid, mawzafin._nb_txt(d->>'craft', 60, ''), mawzafin._nb_txt(d->>'title', 120, ''),
            mawzafin._nb_txt(d->>'price', 60, ''), mawzafin._nb_txt(d->>'note', 300, ''),
            mawzafin._nb_txt(d->>'phone', 20, ''), v_photo, v_area)
    on conflict (id) do nothing;

  elsif v_kind = 'queue' then
    if mawzafin._nb_txt(d->>'craftsman', 60, '') = '' then raise exception 'NEED_CRAFTSMAN'; end if;
    insert into mawzafin.nb_queue (id, person_id, craftsman, craft, price_text, note, photo, area)
    values (v_id, pid, mawzafin._nb_txt(d->>'craftsman', 60, ''), mawzafin._nb_txt(d->>'craft', 60, ''),
            mawzafin._nb_txt(d->>'price', 60, ''), mawzafin._nb_txt(d->>'note', 200, ''), v_photo, v_area)
    on conflict (id) do nothing;

  elsif v_kind = 'job' then
    if mawzafin._nb_txt(d->>'title', 120, '') = '' then raise exception 'NEED_TITLE'; end if;
    insert into mawzafin.nb_jobs (id, person_id, title, employer, details, pay, phone, photo, area)
    values (v_id, pid, mawzafin._nb_txt(d->>'title', 120, ''), mawzafin._nb_txt(d->>'employer', 120, ''),
            mawzafin._nb_txt(d->>'details', 400, ''), mawzafin._nb_txt(d->>'pay', 80, ''),
            mawzafin._nb_txt(d->>'phone', 20, ''), v_photo, v_area)
    on conflict (id) do nothing;

  elsif v_kind = 'lost' then
    if mawzafin._nb_txt(d->>'title', 120, '') = '' then raise exception 'NEED_TITLE'; end if;
    insert into mawzafin.nb_lost (id, person_id, kind, title, details, place, contact, photo, area)
    values (v_id, pid, case when mawzafin._nb_txt(d->>'lost_kind', 10, 'lost') = 'found' then 'found' else 'lost' end,
            mawzafin._nb_txt(d->>'title', 120, ''), mawzafin._nb_txt(d->>'details', 300, ''),
            mawzafin._nb_txt(d->>'place', 120, ''), mawzafin._nb_txt(d->>'contact', 80, ''), v_photo, v_area)
    on conflict (id) do nothing;

  elsif v_kind = 'event' then
    if mawzafin._nb_txt(d->>'title', 120, '') = '' then raise exception 'NEED_TITLE'; end if;
    insert into mawzafin.nb_events (id, person_id, kind, title, place, when_text, note, photo, area)
    values (v_id, pid, case when mawzafin._nb_txt(d->>'event_kind', 16, 'other') in ('farah', 'aza') then mawzafin._nb_txt(d->>'event_kind', 16, 'other') else 'other' end,
            mawzafin._nb_txt(d->>'title', 120, ''), mawzafin._nb_txt(d->>'place', 120, ''),
            mawzafin._nb_txt(d->>'when', 80, ''), mawzafin._nb_txt(d->>'note', 200, ''), v_photo, v_area)
    on conflict (id) do nothing;

  elsif v_kind = 'care' then
    if mawzafin._nb_txt(d->>'elder', 80, '') = '' then raise exception 'NEED_ELDER'; end if;
    insert into mawzafin.nb_care (id, person_id, elder_name, address, request, contact, photo, area)
    values (v_id, pid, mawzafin._nb_txt(d->>'elder', 80, ''), mawzafin._nb_txt(d->>'address', 160, ''),
            mawzafin._nb_txt(d->>'request', 400, ''), mawzafin._nb_txt(d->>'contact', 80, ''), v_photo, v_area)
    on conflict (id) do nothing;

  else
    raise exception 'BAD_KIND';
  end if;

  return jsonb_build_object('ok', true, 'id', v_id, 'kind', v_kind);
end $function$;

-- 7) nb_act: يرفض عنصر من منطقة تانية (WRONG_AREA) لغير المالك
create or replace function mawzafin.nb_act(p_token text, p_kind text, p_id text, p_action text, p_note text)
returns jsonb
language plpgsql
security definer
set search_path to 'mawzafin', 'extensions'
as $function$
declare
  pid uuid;
  v_owner boolean;
  v_area text;
  v_kind text;
  v_action text;
  v_id text;
  v_item_area text;
  v_hit integer := 0;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  v_owner := coalesce(mawzafin._is_owner(pid), false);
  v_area := mawzafin._area_of(pid);
  v_kind := btrim(coalesce(p_kind, ''));
  v_action := btrim(coalesce(p_action, ''));
  v_id := btrim(coalesce(p_id, ''));

  if not v_owner and v_id <> '' then
    if v_kind = 'alert' then select a.area into v_item_area from mawzafin.nb_alerts a where a.id = v_id;
    elsif v_kind = 'group' then select g.area into v_item_area from mawzafin.nb_groups g where g.id = v_id;
    elsif v_kind = 'trip' then select t.area into v_item_area from mawzafin.nb_trips t where t.id = v_id;
    elsif v_kind = 'offer' then select o.area into v_item_area from mawzafin.nb_offers o where o.id = v_id;
    elsif v_kind = 'queue' then select q.area into v_item_area from mawzafin.nb_queue q where q.id = v_id;
    elsif v_kind = 'job' then select j.area into v_item_area from mawzafin.nb_jobs j where j.id = v_id;
    elsif v_kind = 'lost' then select l.area into v_item_area from mawzafin.nb_lost l where l.id = v_id;
    elsif v_kind = 'event' then select e.area into v_item_area from mawzafin.nb_events e where e.id = v_id;
    elsif v_kind = 'care' then select c.area into v_item_area from mawzafin.nb_care c where c.id = v_id;
    else v_item_area := null;
    end if;
    if v_item_area is not null and v_item_area <> v_area then
      raise exception 'WRONG_AREA';
    end if;
  end if;

  if v_action = 'join' and v_kind = 'group' then
    insert into mawzafin.nb_group_joins (order_id, person_id, note, area)
    select g.id, pid, mawzafin._nb_txt(p_note, 120, ''), g.area
      from mawzafin.nb_groups g where g.id = v_id and g.status = 'open' and g.person_id <> pid
    on conflict (order_id, person_id) do nothing;
    get diagnostics v_hit = row_count;
    return jsonb_build_object('ok', v_hit > 0);

  elsif v_action = 'leave' and v_kind = 'group' then
    delete from mawzafin.nb_group_joins where order_id = v_id and person_id = pid;
    return jsonb_build_object('ok', true);

  elsif v_action = 'join' and v_kind = 'trip' then
    insert into mawzafin.nb_trip_joins (trip_id, person_id, area)
    select t.id, pid, t.area from mawzafin.nb_trips t where t.id = v_id and t.status = 'open' and t.person_id <> pid
    on conflict (trip_id, person_id) do nothing;
    get diagnostics v_hit = row_count;
    return jsonb_build_object('ok', v_hit > 0);

  elsif v_action = 'leave' and v_kind = 'trip' then
    delete from mawzafin.nb_trip_joins where trip_id = v_id and person_id = pid;
    return jsonb_build_object('ok', true);

  elsif v_action = 'join' and v_kind = 'care' then
    insert into mawzafin.nb_care_helps (request_id, person_id, note, area)
    select c.id, pid, mawzafin._nb_txt(p_note, 120, ''), c.area
      from mawzafin.nb_care c where c.id = v_id and c.status = 'open' and c.person_id <> pid
    on conflict (request_id, person_id) do nothing;
    get diagnostics v_hit = row_count;
    return jsonb_build_object('ok', v_hit > 0);

  elsif v_action = 'leave' and v_kind = 'care' then
    delete from mawzafin.nb_care_helps where request_id = v_id and person_id = pid;
    return jsonb_build_object('ok', true);

  elsif v_action = 'done' and v_kind = 'care' then
    update mawzafin.nb_care_helps set done = true where request_id = v_id and person_id = pid;
    get diagnostics v_hit = row_count;
    return jsonb_build_object('ok', v_hit > 0);

  elsif v_action = 'done' and v_kind = 'queue' then
    update mawzafin.nb_queue set status = 'done' where id = v_id and status = 'waiting' and (person_id = pid or v_owner);
    get diagnostics v_hit = row_count;
    return jsonb_build_object('ok', v_hit > 0);

  elsif v_action = 'leave' and v_kind = 'queue' then
    update mawzafin.nb_queue set status = 'left' where id = v_id and status = 'waiting' and person_id = pid;
    get diagnostics v_hit = row_count;
    return jsonb_build_object('ok', v_hit > 0);

  elsif v_action = 'close' and v_kind = 'alert' then
    update mawzafin.nb_alerts set resolved = true where id = v_id and (person_id = pid or v_owner);
    get diagnostics v_hit = row_count;
    return jsonb_build_object('ok', v_hit > 0);

  elsif v_action = 'close' and v_kind in ('group', 'trip') then
    if v_kind = 'group' then
      update mawzafin.nb_groups set status = 'done' where id = v_id and status = 'open' and (person_id = pid or v_owner);
    else
      update mawzafin.nb_trips set status = 'done' where id = v_id and status = 'open' and (person_id = pid or v_owner);
    end if;
    get diagnostics v_hit = row_count;
    return jsonb_build_object('ok', v_hit > 0);

  elsif v_action = 'close' and v_kind = 'lost' then
    update mawzafin.nb_lost set status = 'done' where id = v_id and status = 'open' and (person_id = pid or v_owner);
    get diagnostics v_hit = row_count;
    return jsonb_build_object('ok', v_hit > 0);

  elsif v_action = 'close' and v_kind = 'care' then
    update mawzafin.nb_care set status = 'done' where id = v_id and status = 'open' and (person_id = pid or v_owner);
    get diagnostics v_hit = row_count;
    return jsonb_build_object('ok', v_hit > 0);

  elsif v_action = 'close' and v_kind = 'offer' then
    delete from mawzafin.nb_offers where id = v_id and (person_id = pid or v_owner);
    get diagnostics v_hit = row_count;
    return jsonb_build_object('ok', v_hit > 0);

  elsif v_action = 'close' and v_kind = 'job' then
    delete from mawzafin.nb_jobs where id = v_id and (person_id = pid or v_owner);
    get diagnostics v_hit = row_count;
    return jsonb_build_object('ok', v_hit > 0);

  elsif v_action = 'close' and v_kind = 'event' then
    delete from mawzafin.nb_events where id = v_id and (person_id = pid or v_owner);
    get diagnostics v_hit = row_count;
    return jsonb_build_object('ok', v_hit > 0);
  end if;

  return jsonb_build_object('ok', false);
end $function$;

-- 8) nb_comment: التعليق على عنصر من منطقة تانية يترفض WRONG_AREA
create or replace function mawzafin.nb_comment(p_token text, p_kind text, p_item_id text, p_body text)
returns jsonb
language plpgsql
security definer
set search_path to 'mawzafin', 'extensions'
as $function$
declare
  pid uuid;
  v_owner boolean;
  v_area text;
  v_kind text;
  v_item text;
  v_body text;
  v_item_area text;
  v_id text;
  v_cnt integer;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  v_owner := coalesce(mawzafin._is_owner(pid), false);
  v_area := mawzafin._area_of(pid);
  v_kind := btrim(coalesce(p_kind, ''));
  v_item := left(btrim(coalesce(p_item_id, '')), 64);
  v_body := mawzafin._nb_txt(p_body, 400, '');
  if v_item = '' then raise exception 'NOT_FOUND'; end if;
  if v_body = '' then raise exception 'NEED_BODY'; end if;

  if v_kind = 'alert' then
    select a.area into v_item_area from mawzafin.nb_alerts a where a.id = v_item;
  elsif v_kind = 'group' then
    select g.area into v_item_area from mawzafin.nb_groups g where g.id = v_item;
  elsif v_kind = 'trip' then
    select t.area into v_item_area from mawzafin.nb_trips t where t.id = v_item;
  elsif v_kind = 'offer' then
    select o.area into v_item_area from mawzafin.nb_offers o where o.id = v_item;
  elsif v_kind = 'queue' then
    select q.area into v_item_area from mawzafin.nb_queue q where q.id = v_item;
  elsif v_kind = 'job' then
    select j.area into v_item_area from mawzafin.nb_jobs j where j.id = v_item;
  elsif v_kind = 'lost' then
    select l.area into v_item_area from mawzafin.nb_lost l where l.id = v_item;
  elsif v_kind = 'event' then
    select e.area into v_item_area from mawzafin.nb_events e where e.id = v_item;
  elsif v_kind = 'care' then
    select c.area into v_item_area from mawzafin.nb_care c where c.id = v_item;
  else
    raise exception 'BAD_KIND';
  end if;
  if v_item_area is null then raise exception 'NOT_FOUND'; end if;
  if not v_owner and v_item_area <> v_area then raise exception 'WRONG_AREA'; end if;

  select count(*) into v_cnt from mawzafin.nb_comments
   where person_id = pid and created_at > now() - interval '1 minute';
  if v_cnt >= 20 then raise exception 'TOO_FAST'; end if;

  v_id := 'nbc-' || replace(gen_random_uuid()::text, '-', '');
  insert into mawzafin.nb_comments (id, kind, item_id, person_id, body, area)
  values (v_id, v_kind, v_item, pid, v_body, v_item_area);
  return jsonb_build_object('ok', true, 'id', v_id);
end $function$;

-- 9) nb_comments: قراءة التعليقات بمنطقة صاحب الجلسة (مع p_area للمالك)
drop function if exists mawzafin.nb_comments(text, text, text);
create function mawzafin.nb_comments(p_token text, p_kind text, p_item_id text, p_area text default null)
returns jsonb
language plpgsql
stable security definer
set search_path to 'mawzafin', 'extensions'
as $function$
declare
  pid uuid;
  v_owner boolean;
  v_filter text;
  v_kind text;
  v_item text;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  v_owner := coalesce(mawzafin._is_owner(pid), false);
  v_kind := btrim(coalesce(p_kind, ''));
  v_item := btrim(coalesce(p_item_id, ''));
  if v_owner then
    v_filter := nullif(btrim(coalesce(p_area, '')), '');
  else
    v_filter := mawzafin._area_of(pid);
  end if;

  return jsonb_build_object('comments', coalesce((
    select jsonb_agg(x order by x_at asc) from (
      select c.created_at as x_at, jsonb_build_object(
        'id', c.id,
        'author', coalesce(nullif(p.name, ''), 'جار'),
        'body', c.body,
        'created_at', c.created_at,
        'mine', c.person_id = pid,
        'can_delete', (c.person_id = pid or v_owner)
      ) as x
      from mawzafin.nb_comments c left join mawzafin.people p on p.id = c.person_id
      where c.kind = v_kind and c.item_id = v_item
        and (v_filter is null or c.area = v_filter)
      order by c.created_at asc limit 100) q), '[]'::jsonb));
end $function$;

-- 10) _nb_list_v84 + nb_list: القراءة بمنطقة صاحب الجلسة (المالك يقدر يحدد p_area)
create or replace function mawzafin._nb_list_v84(p_token text, p_area text)
returns jsonb
language plpgsql
stable security definer
set search_path to 'mawzafin', 'extensions'
as $function$
declare
  pid uuid;
  v_owner boolean;
  v_filter text;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  v_owner := coalesce(mawzafin._is_owner(pid), false);
  if v_owner then
    v_filter := nullif(btrim(coalesce(p_area, '')), '');
  else
    v_filter := mawzafin._area_of(pid);
  end if;

  return jsonb_build_object(
    'alerts', coalesce((
      select jsonb_agg(x order by x_at desc) from (
        select a.created_at as x_at, jsonb_build_object(
          'id', a.id, 'kind', a.kind, 'note', a.note, 'resolved', a.resolved,
          'photo', coalesce(a.photo, ''),
          'created_at', a.created_at, 'mine', a.person_id = pid,
          'name', coalesce(nullif(p.name, ''), 'جار')) as x
        from mawzafin.nb_alerts a left join mawzafin.people p on p.id = a.person_id
        where a.resolved = false and a.created_at > now() - interval '48 hours'
          and (v_filter is null or a.area = v_filter)
        order by a.created_at desc limit 30) q), '[]'::jsonb),

    'groups', coalesce((
      select jsonb_agg(x order by x_at desc) from (
        select g.created_at as x_at, jsonb_build_object(
          'id', g.id, 'shop', g.shop_name, 'items', g.items, 'people', g.target_people,
          'amount', g.target_amount, 'note', g.note, 'status', g.status,
          'photo', coalesce(g.photo, ''),
          'created_at', g.created_at, 'mine', g.person_id = pid,
          'name', coalesce(nullif(p.name, ''), 'جار'),
          'join_count', (select count(*) from mawzafin.nb_group_joins j where j.order_id = g.id),
          'joined', exists(select 1 from mawzafin.nb_group_joins j where j.order_id = g.id and j.person_id = pid),
          'joiners', coalesce((select jsonb_agg(coalesce(nullif(p2.name, ''), 'جار') order by j.created_at)
            from mawzafin.nb_group_joins j left join mawzafin.people p2 on p2.id = j.person_id
            where j.order_id = g.id), '[]'::jsonb)) as x
        from mawzafin.nb_groups g left join mawzafin.people p on p.id = g.person_id
        where g.status = 'open' and g.created_at > now() - interval '14 days'
          and (v_filter is null or g.area = v_filter)
        order by g.created_at desc limit 30) q), '[]'::jsonb),

    'trips', coalesce((
      select jsonb_agg(x order by x_at desc) from (
        select t.created_at as x_at, jsonb_build_object(
          'id', t.id, 'from', t.from_place, 'to', t.to_place, 'when', t.when_text,
          'seats', t.seats, 'note', t.note, 'contact', t.contact, 'status', t.status,
          'photo', coalesce(t.photo, ''),
          'created_at', t.created_at, 'mine', t.person_id = pid,
          'name', coalesce(nullif(p.name, ''), 'جار'),
          'join_count', (select count(*) from mawzafin.nb_trip_joins j where j.trip_id = t.id),
          'joined', exists(select 1 from mawzafin.nb_trip_joins j where j.trip_id = t.id and j.person_id = pid),
          'joiners', coalesce((select jsonb_agg(coalesce(nullif(p2.name, ''), 'جار') order by j.created_at)
            from mawzafin.nb_trip_joins j left join mawzafin.people p2 on p2.id = j.person_id
            where j.trip_id = t.id), '[]'::jsonb)) as x
        from mawzafin.nb_trips t left join mawzafin.people p on p.id = t.person_id
        where t.status = 'open' and t.created_at > now() - interval '7 days'
          and (v_filter is null or t.area = v_filter)
        order by t.created_at desc limit 30) q), '[]'::jsonb),

    'offers', coalesce((
      select jsonb_agg(x order by x_at desc) from (
        select o.created_at as x_at, jsonb_build_object(
          'id', o.id, 'craft', o.craft, 'title', o.title, 'price', o.price, 'note', o.note,
          'phone', o.phone, 'photo', coalesce(o.photo, ''), 'created_at', o.created_at, 'mine', o.person_id = pid,
          'name', coalesce(nullif(p.name, ''), 'جار')) as x
        from mawzafin.nb_offers o left join mawzafin.people p on p.id = o.person_id
        where o.created_at > now() - interval '30 days'
          and (v_filter is null or o.area = v_filter)
        order by o.created_at desc limit 40) q), '[]'::jsonb),

    'queue', coalesce((
      select jsonb_agg(x order by craftsman asc, x_at asc) from (
        select q.craftsman, q.created_at as x_at, jsonb_build_object(
          'id', q.id, 'craftsman', q.craftsman, 'craft', q.craft, 'price', q.price_text, 'note', q.note,
          'photo', coalesce(q.photo, ''),
          'position', (select count(*) from mawzafin.nb_queue q2
                        where q2.craftsman = q.craftsman and q2.status = 'waiting' and q2.created_at <= q.created_at
                          and q2.area = q.area),
          'created_at', q.created_at, 'mine', q.person_id = pid,
          'name', coalesce(nullif(p.name, ''), 'جار')) as x
        from mawzafin.nb_queue q left join mawzafin.people p on p.id = q.person_id
        where q.status = 'waiting' and q.created_at > now() - interval '7 days'
          and (v_filter is null or q.area = v_filter)) q), '[]'::jsonb),

    'jobs', coalesce((
      select jsonb_agg(x order by x_at desc) from (
        select j.created_at as x_at, jsonb_build_object(
          'id', j.id, 'title', j.title, 'employer', j.employer, 'details', j.details, 'pay', j.pay,
          'phone', j.phone, 'photo', coalesce(j.photo, ''), 'created_at', j.created_at, 'mine', j.person_id = pid,
          'name', coalesce(nullif(p.name, ''), 'جار')) as x
        from mawzafin.nb_jobs j left join mawzafin.people p on p.id = j.person_id
        where j.created_at > now() - interval '30 days'
          and (v_filter is null or j.area = v_filter)
        order by j.created_at desc limit 40) q), '[]'::jsonb),

    'lost', coalesce((
      select jsonb_agg(x order by x_at desc) from (
        select l.created_at as x_at, jsonb_build_object(
          'id', l.id, 'lost_kind', l.kind, 'title', l.title, 'details', l.details, 'place', l.place,
          'contact', l.contact, 'status', l.status, 'photo', coalesce(l.photo, ''),
          'created_at', l.created_at, 'mine', l.person_id = pid,
          'name', coalesce(nullif(p.name, ''), 'جار')) as x
        from mawzafin.nb_lost l left join mawzafin.people p on p.id = l.person_id
        where l.status = 'open' and l.created_at > now() - interval '30 days'
          and (v_filter is null or l.area = v_filter)
        order by l.created_at desc limit 40) q), '[]'::jsonb),

    'events', coalesce((
      select jsonb_agg(x order by x_at desc) from (
        select e.created_at as x_at, jsonb_build_object(
          'id', e.id, 'event_kind', e.kind, 'title', e.title, 'place', e.place, 'when', e.when_text,
          'note', e.note, 'photo', coalesce(e.photo, ''), 'created_at', e.created_at, 'mine', e.person_id = pid,
          'name', coalesce(nullif(p.name, ''), 'جار')) as x
        from mawzafin.nb_events e left join mawzafin.people p on p.id = e.person_id
        where e.created_at > now() - interval '30 days'
          and (v_filter is null or e.area = v_filter)
        order by e.created_at desc limit 40) q), '[]'::jsonb),

    'care', coalesce((
      select jsonb_agg(x order by x_at desc) from (
        select c.created_at as x_at, jsonb_build_object(
          'id', c.id, 'elder', c.elder_name, 'address', c.address, 'request', c.request,
          'contact', c.contact, 'status', c.status, 'photo', coalesce(c.photo, ''),
          'created_at', c.created_at, 'mine', c.person_id = pid,
          'name', coalesce(nullif(p.name, ''), 'جار'),
          'helped', exists(select 1 from mawzafin.nb_care_helps h where h.request_id = c.id and h.person_id = pid),
          'helps', coalesce((select jsonb_agg(jsonb_build_object('name', coalesce(nullif(p2.name, ''), 'جار'), 'done', h.done) order by h.created_at)
            from mawzafin.nb_care_helps h left join mawzafin.people p2 on p2.id = h.person_id
            where h.request_id = c.id), '[]'::jsonb)) as x
        from mawzafin.nb_care c left join mawzafin.people p on p.id = c.person_id
        where c.status = 'open' and c.created_at > now() - interval '14 days'
          and (v_filter is null or c.area = v_filter)
        order by c.created_at desc limit 30) q), '[]'::jsonb)
  );
end $function$;

drop function if exists mawzafin.nb_list(text);
create function mawzafin.nb_list(p_token text, p_area text default null)
returns jsonb
language sql
stable security definer
set search_path to 'mawzafin', 'extensions'
as $function$
  with b as (select mawzafin._nb_list_v84(p_token, p_area) as j)
  select jsonb_build_object(
    'alerts', mawzafin._nb_counts(j->'alerts', 'alert'),
    'groups', mawzafin._nb_counts(j->'groups', 'group'),
    'trips', mawzafin._nb_counts(j->'trips', 'trip'),
    'offers', mawzafin._nb_counts(j->'offers', 'offer'),
    'queue', mawzafin._nb_counts(j->'queue', 'queue'),
    'jobs', mawzafin._nb_counts(j->'jobs', 'job'),
    'lost', mawzafin._nb_counts(j->'lost', 'lost'),
    'events', mawzafin._nb_counts(j->'events', 'event'),
    'care', mawzafin._nb_counts(j->'care', 'care')
  )
  from b;
$function$;

-- 11) review_confirm: يختم منطقة المحل; review_verified: قائمة الموثّق بمنطقة صاحب الجلسة
create or replace function mawzafin.review_confirm(p_token text, p_review_id text)
returns jsonb
language plpgsql
security definer
set search_path to 'mawzafin', 'extensions'
as $function$
declare
  pid uuid;
  v_cust uuid;
  v_shop text;
  v_owner uuid;
  v_shop_area text;
  v_cok boolean := false;
  v_sok boolean := false;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;

  select r.person_id, r.shop_id, s.owner_person, s.area
    into v_cust, v_shop, v_owner, v_shop_area
    from mawzafin.reviews r
    left join mawzafin.shops s on s.id = r.shop_id
   where r.id = p_review_id;
  if not found then raise exception 'NO_REVIEW'; end if;

  if v_cust = pid then
    v_cok := true;
  elsif v_owner = pid or mawzafin._is_owner(pid) then
    v_sok := true;
  else
    raise exception 'NOT_PARTY';
  end if;

  insert into mawzafin.nb_review_confirm (review_id, shop_id, customer_person, customer_ok, shop_ok, updated_at, area)
  values (p_review_id, v_shop, v_cust, v_cok, v_sok, now(), coalesce(v_shop_area, mawzafin._area_of(pid)))
  on conflict (review_id) do update
    set customer_ok = mawzafin.nb_review_confirm.customer_ok or excluded.customer_ok,
        shop_ok = mawzafin.nb_review_confirm.shop_ok or excluded.shop_ok,
        shop_id = coalesce(mawzafin.nb_review_confirm.shop_id, excluded.shop_id),
        customer_person = coalesce(mawzafin.nb_review_confirm.customer_person, excluded.customer_person),
        updated_at = now();

  update mawzafin.nb_review_confirm
     set verified_at = coalesce(verified_at, now())
   where review_id = p_review_id and customer_ok and shop_ok and verified_at is null;

  return (select jsonb_build_object('ok', true, 'review_id', review_id,
            'customer_ok', customer_ok, 'shop_ok', shop_ok,
            'verified', (customer_ok and shop_ok))
      from mawzafin.nb_review_confirm where review_id = p_review_id);
end $function$;

drop function if exists mawzafin.review_verified(text);
create function mawzafin.review_verified(p_token text, p_area text default null)
returns jsonb
language plpgsql
stable security definer
set search_path to 'mawzafin', 'extensions'
as $function$
declare
  pid uuid;
  v_owner boolean;
  v_filter text;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  v_owner := coalesce(mawzafin._is_owner(pid), false);
  if v_owner then
    v_filter := nullif(btrim(coalesce(p_area, '')), '');
  else
    v_filter := mawzafin._area_of(pid);
  end if;

  return jsonb_build_object(
    'party', coalesce((
      select jsonb_agg(x order by x_at desc) from (
        select r.created_at as x_at, jsonb_build_object(
          'review_id', r.id, 'shop_id', r.shop_id, 'shop', coalesce(s.name, ''),
          'author', r.author, 'stars', r.stars, 'body', r.body, 'created_at', r.created_at,
          'customer_ok', coalesce(c.customer_ok, false),
          'shop_ok', coalesce(c.shop_ok, false),
          'verified', (coalesce(c.customer_ok, false) and coalesce(c.shop_ok, false)),
          'role', case when r.person_id = pid then 'customer' else 'shop' end
        ) as x
        from mawzafin.reviews r
        left join mawzafin.shops s on s.id = r.shop_id
        left join mawzafin.nb_review_confirm c on c.review_id = r.id
        where r.person_id = pid or s.owner_person = pid
        order by r.created_at desc limit 30) q), '[]'::jsonb),
    'verified', coalesce((
      select jsonb_agg(x order by x_at desc) from (
        select c.verified_at as x_at, jsonb_build_object(
          'review_id', c.review_id, 'shop_id', c.shop_id, 'shop', coalesce(s.name, ''),
          'author', coalesce(r.author, ''), 'stars', coalesce(r.stars, 0), 'body', coalesce(r.body, ''),
          'verified_at', c.verified_at) as x
        from mawzafin.nb_review_confirm c
        left join mawzafin.shops s on s.id = c.shop_id
        left join mawzafin.reviews r on r.id = c.review_id
        where c.verified_at is not null
          and (v_filter is null or s.area = v_filter)
        order by c.verified_at desc limit 60) q), '[]'::jsonb)
  );
end $function$;

-- 12) rides_open: يفلتر بمنطقة صاحب الجلسة (المالك يشوف الكل)
create or replace function mawzafin.rides_open(p_token text)
returns jsonb
language plpgsql
security definer
set search_path to 'mawzafin'
as $function$
declare
  pid uuid;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', r.id, 'kind', r.kind, 'from_place', r.from_place, 'to_place', r.to_place,
      'created_at', r.created_at, 'status', r.status,
      'members', (select count(*) from mawzafin.ride_members m where m.ride_id = r.id),
      'mine', (r.created_by = pid), 'driver_mine', (r.driver_id = pid)
    ) order by r.created_at desc)
    from mawzafin.rides r
    where r.status in ('open', 'taken')
      and r.created_at > now() - interval '12 hours'
      and (mawzafin._is_owner(pid) or r.area = mawzafin._area_of(pid))
  ), '[]'::jsonb);
end $function$;

-- 13) الصلاحيات
grant execute on function mawzafin.nb_post(text, text, text, jsonb) to anon, authenticated;
grant execute on function mawzafin.nb_act(text, text, text, text, text) to anon, authenticated;
grant execute on function mawzafin.nb_comment(text, text, text, text) to anon, authenticated;
grant execute on function mawzafin.nb_comment_del(text, text) to anon, authenticated;
grant execute on function mawzafin.review_confirm(text, text) to anon, authenticated;
grant execute on function mawzafin.nb_list(text, text) to anon, authenticated;
grant execute on function mawzafin.nb_comments(text, text, text, text) to anon, authenticated;
grant execute on function mawzafin.review_verified(text, text) to anon, authenticated;
grant execute on function mawzafin.rides_open(text) to anon, authenticated;
revoke execute on function mawzafin._nb_list_v84(text, text) from public, anon, authenticated;

notify pgrst, 'reload schema';
