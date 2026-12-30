-- v83: إصلاحات أمنية سريعة (اتطبقت على قاعدة البيانات 2026-12-30)
-- 1) app_state_impl: من غير جلسة صحيحة مفيش fallback لمنطقة 'mawzafin' — بيرجع فاضي بدل ما يسرّب محلات وشات منطقة الموظفين لأي حد.
-- 2) craft_public / reg_public / driver_public / broker_public: لازم جلسة صحيحة (p_token)؛ من غيرها بترجع []. (قبل كده _pid الغلط كان بيرجع منطقة الموظفين افتراضي.)
-- 3) craft_public و reg_public: اتضاف search_path ('mawzafin','extensions') — كانوا SECURITY DEFINER من غيره.
-- 4) sign_in_phone: جهاز داخل بحساب مش بيتنقل لحساب تاني بمجرد ما يتبعت رقم تليفون (اتصلح المنطق).
-- 5) sign_in_v2: مش بيكتب رقم على الحساب لو الرقم مستخدم على حساب تاني (منع تكرار الأرقام من مسار الدخول).
-- 6) RLS اتفعّل على جدول النسخة الاحتياطية _support_fn_backup، وسحب تنفيذ _area_of من public/anon/authenticated.
-- ملاحظة: الدوال في السكيما ليها PUBLIC EXECUTE افتراضيًا — أي منع لازم يبقى REVOKE ... FROM PUBLIC.

create or replace function mawzafin.app_state_impl(p_token text, p_area text default null::text)
returns jsonb
language plpgsql
security definer
set search_path to 'mawzafin'
as $function$
declare pid uuid; v_owner boolean; v_area text;
begin
  pid := mawzafin._pid(p_token);
  if pid is not null then update mawzafin.people set last_seen = now() where id = pid; end if;
  v_owner := coalesce((select o.is_owner from mawzafin.people o where o.id = pid), false);
  v_area := coalesce((select p.area from mawzafin.people p where p.id = pid), 'mawzafin');
  if v_owner and p_area is not null and p_area <> '' then v_area := p_area; end if;
  if pid is null then v_area := null; end if;
  return jsonb_build_object(
    'is_owner', v_owner,
    'my_area', v_area,
    'area_filter', case when v_owner and (p_area is null or p_area = '') then null else v_area end,
    'areas', (select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'label', a.label) order by a.sort), '[]'::jsonb) from mawzafin.areas a where a.active),
    'stats', case when pid is null then null else (select jsonb_build_object('registered', case when v_owner then count(*) else null end, 'active_now', count(*) filter (where last_seen > now() - interval '15 minutes')) from mawzafin.people) end,
    'categories', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'label', c.label, 'color', c.color, 'icon', c.icon, 'sort', c.sort) order by c.sort), '[]'::jsonb) from mawzafin.categories c),
    'shops', (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'name', s.name, 'category_id', s.category_id, 'photo_key', s.photo_key, 'open', s.open, 'status_label', s.status_label, 'hours', s.hours, 'closes_at', s.closes_at, 'quote', s.quote, 'quote_by', s.quote_by, 'address', s.address, 'phone', s.phone, 'about', s.about, 'verified', s.verified, 'breakdown', s.breakdown, 'area', s.area, 'created_at', s.updated_at, 'mine', (s.created_by is not null and s.created_by = pid)) order by s.updated_at desc), '[]'::jsonb) from mawzafin.shops s where (v_owner and (p_area is null or p_area = '')) or s.area = v_area),
    'offers', (select coalesce(jsonb_agg(jsonb_build_object('id', o.id, 'shop_id', o.shop_id, 'kind', o.kind, 'title', o.title, 'terms', o.terms, 'active', o.active)), '[]'::jsonb) from mawzafin.offers o join mawzafin.shops s on s.id = o.shop_id where (v_owner and (p_area is null or p_area = '')) or s.area = v_area),
    'follows', (select coalesce(jsonb_agg(f.shop_id), '[]'::jsonb) from mawzafin.follows f where f.person_id = pid),
    'reviews', (select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'shop_id', r.shop_id, 'author', case when v_owner then r.author else 'مجهول الهوية' end, 'masked', (not v_owner), 'stars', r.stars, 'body', r.body, 'reply', r.reply, 'helpful', (select count(*) from mawzafin.review_helpful h where h.review_id = r.id), 'helpful_mine', (select exists(select 1 from mawzafin.review_helpful h where h.review_id = r.id and h.person_id = pid)), 'created_at', r.created_at, 'mine', (r.person_id is not null and r.person_id = pid)) order by r.created_at desc), '[]'::jsonb) from mawzafin.reviews r join mawzafin.shops s on s.id = r.shop_id where (v_owner and (p_area is null or p_area = '')) or s.area = v_area),
    'complaints', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'target', c.target, 'reason', c.reason, 'body', c.body, 'author', case when v_owner then c.author else 'مجهول الهوية' end, 'status', c.status, 'reply', c.reply, 'replied_at', c.replied_at, 'created_at', c.created_at, 'mine', (c.person_id is not null and c.person_id = pid)) order by c.created_at desc), '[]'::jsonb) from mawzafin.complaints c where (v_owner and (p_area is null or p_area = '')) or c.area = v_area),
    'my_suggestions', (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'body', s.body, 'created_at', s.created_at, 'reply', s.reply, 'replied_at', s.replied_at) order by s.created_at desc), '[]'::jsonb) from mawzafin.suggestions s where s.person_id = pid),
    'chat', (select coalesce(jsonb_agg(x order by x ->> 'created_at'), '[]'::jsonb) from (
        select jsonb_build_object('id', m.id, 'author', case when m.is_support then 'الدعم' when m.person_id = pid then 'أنت' else 'مجهول الهوية' end, 'body', m.body, 'photo_key', m.photo_key, 'lat', m.lat, 'lon', m.lon, 'created_at', m.created_at, 'support', coalesce(m.is_support, false), 'mine', (m.person_id is not null and m.person_id = pid)) as x
        from mawzafin.chat_messages m
        where m.deleted_at is null and ((v_owner and (p_area is null or p_area = '')) or m.area = v_area)
        order by m.created_at desc limit 150
      ) t),
    'rides', (select coalesce(jsonb_agg(jsonb_build_object('id', d.id, 'kind', d.kind, 'from_place', d.from_place, 'to_place', d.to_place, 'status', d.status, 'created_at', d.created_at, 'taken_at', d.taken_at, 'fare', d.fare, 'mine', (d.created_by is not null and d.created_by = pid), 'driver_mine', (d.driver_id is not null and d.driver_id = pid), 'members', (select count(*) from mawzafin.ride_members rm2 where rm2.ride_id = d.id)) order by d.created_at desc), '[]'::jsonb) from mawzafin.rides d where mawzafin.ride_live(d.id) and ((v_owner and (p_area is null or p_area = '')) or d.area = v_area)),
    'ride_members', (select coalesce(jsonb_agg(jsonb_build_object('ride_id', rm.ride_id, 'mine', (rm.person_id = pid))), '[]'::jsonb) from mawzafin.ride_members rm join mawzafin.rides d on d.id = rm.ride_id where mawzafin.ride_live(rm.ride_id) and ((v_owner and (p_area is null or p_area = '')) or d.area = v_area)),
    'ride_messages', (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'ride_id', x.ride_id, 'author', case when x.person_id = pid then 'أنت' else 'مجهول الهوية' end, 'body', x.body, 'lat', x.lat, 'lon', x.lon, 'created_at', x.created_at, 'mine', (x.person_id is not null and x.person_id = pid)) order by x.created_at), '[]'::jsonb) from mawzafin.ride_messages x join mawzafin.rides d on d.id = x.ride_id where x.deleted_at is null and mawzafin.ride_live(x.ride_id) and ((v_owner and (p_area is null or p_area = '')) or d.area = v_area))
  );
end $function$;

create or replace function mawzafin.craft_public(p_trade text default null, p_token text default null)
returns jsonb
language plpgsql
security definer
set search_path to 'mawzafin', 'extensions'
as $function$
declare v_trade text; pid uuid;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then return '[]'::jsonb; end if;
  v_trade := nullif(btrim(coalesce(p_trade, '')), '');
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', r.id, 'name', r.name, 'available', r.available, 'trade', coalesce(r.data->>'trade', ''), 'area', coalesce(r.data->>'area', ''), 'hours', coalesce(r.data->>'hours', ''), 'note', coalesce(r.data->>'note', ''), 'created_at', r.created_at,
      'rating_avg', coalesce((select round(avg(x.stars)::numeric, 1) from mawzafin.reg_ratings x where x.reg_id = r.id), 0),
      'rating_count', (select count(*) from mawzafin.reg_ratings x where x.reg_id = r.id),
      'contacts', (select count(*) from mawzafin.tap_events e where e.target_id = r.id and e.action in ('contact','call')),
      'phone', nullif(btrim(coalesce(r.phone, '')), '')
    ) order by r.available desc, r.created_at desc)
    from mawzafin.registrations r
    where r.kind = 'craft' and r.area = mawzafin._area_of(pid) and (v_trade is null or coalesce(r.data->>'trade', '') = v_trade)
  ), '[]'::jsonb);
end $function$;

create or replace function mawzafin.reg_public(p_token text default null)
returns jsonb
language plpgsql
security definer
set search_path to 'mawzafin', 'extensions'
as $function$
declare pid uuid;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then return '[]'::jsonb; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', r.id, 'kind', r.kind, 'name', r.name, 'available', r.available,
      'data', coalesce((
        select jsonb_object_agg(s.k, s.v) from (
          select kv.key as k,
            case when jsonb_typeof(kv.value) = 'string' then
              case when btrim(kv.value #>> '{}') = '' then kv.value else to_jsonb(nullif(btrim(regexp_replace(kv.value #>> '{}', '(0?1[0125][0-9]{8}|201[0125][0-9]{8})', '', 'g')), '')) end
            else kv.value end as v
          from jsonb_each(r.data) kv
          where lower(kv.key) not in ('phone','mobile','phone2','mobile2','whatsapp','whatsapp2','tel','telephone','contact','رقم','موبايل','تليفون','واتساب')
        ) s where s.v is not null
      ), '{}'::jsonb),
      'created_at', r.created_at,
      'asks', (select count(*) from mawzafin.driver_requests d where d.registration_id = r.id),
      'rating_avg', coalesce((select round(avg(x.stars)::numeric, 1) from mawzafin.reg_ratings x where x.reg_id = r.id), 0),
      'rating_count', (select count(*) from mawzafin.reg_ratings x where x.reg_id = r.id),
      'contacts', (select count(*) from mawzafin.tap_events e where e.target_id = r.id and e.action in ('contact','call')),
      'phone', case when r.kind = 'driver' then nullif(btrim(coalesce(r.phone, '')), '') else null end
    ) order by (select count(*) from mawzafin.driver_requests d where d.registration_id = r.id) desc, r.created_at desc)
    from mawzafin.registrations r where r.area = mawzafin._area_of(pid)
  ), '[]'::jsonb);
end $function$;

create or replace function mawzafin.driver_public(p_token text default null)
returns jsonb
language plpgsql
stable security definer
set search_path to 'mawzafin'
as $function$
begin
  if mawzafin._pid(p_token) is null then return '[]'::jsonb; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', r.id, 'name', r.name, 'vehicle', coalesce(r.data->>'vehicle', ''), 'area', coalesce(r.data->>'area', ''), 'hours', coalesce(r.data->>'hours', ''), 'available', r.available) order by r.available desc, r.created_at desc)
    from mawzafin.registrations r where r.kind = 'driver' and r.area = mawzafin._area_of(mawzafin._pid(p_token))
  ), '[]'::jsonb);
end $function$;

create or replace function mawzafin.broker_public(p_token text default null)
returns jsonb
language plpgsql
stable security definer
set search_path to 'mawzafin'
as $function$
begin
  if mawzafin._pid(p_token) is null then return '[]'::jsonb; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', r.id, 'name', r.name, 'kind', coalesce(r.data->>'kind', ''), 'space', coalesce(r.data->>'space', ''), 'rooms', coalesce(r.data->>'rooms', ''), 'floor', coalesce(r.data->>'floor', ''), 'finish', coalesce(r.data->>'finish', ''), 'zone', coalesce(r.data->>'zone', ''), 'price', coalesce(r.data->>'price', ''), 'note', coalesce(r.data->>'note', '')) order by r.created_at desc)
    from mawzafin.registrations r where r.kind = 'sell' and r.area = mawzafin._area_of(mawzafin._pid(p_token))
  ), '[]'::jsonb);
end $function$;

create or replace function mawzafin.sign_in_phone(v_hash text, v_name text)
returns jsonb
language plpgsql
security definer
set search_path to 'mawzafin', 'extensions'
as $function$
declare v uuid; v_old text; v_phone text; v_cur uuid;
begin
  v_phone := nullif(btrim(coalesce(current_setting('mawzafin.phone', true), '')), '');
  if v_phone is null then return null; end if;
  select id, name into v, v_old from mawzafin.people where phone = v_phone and token_hash is not null order by last_seen desc nulls last limit 1 for update;
  if v is null then return null; end if;
  select person_id into v_cur from mawzafin.person_devices where token_hash = v_hash;
  if v_cur is null then select id into v_cur from mawzafin.people where token_hash = v_hash; end if;
  if v_cur is not null and v_cur <> v then return null; end if;
  insert into mawzafin.person_devices (person_id, token_hash, label) values (v, v_hash, null) on conflict (token_hash) do nothing;
  update mawzafin.people set last_seen = now() where id = v;
  begin perform mawzafin.log_sign_in(v_old, v_hash, 'phone_match'); exception when others then null; end;
  return jsonb_build_object('ok', true, 'adopted', true, 'name', v_old, 'renamed', false, 'name_taken', false);
end $function$;

create or replace function mawzafin.sign_in_v2(p_token text, p_name text, p_create boolean default true, p_client text default null::text, p_phone text default null::text)
returns jsonb
language plpgsql
security definer
set search_path to 'mawzafin', 'extensions'
as $function$
declare v jsonb; v_phone text; pid uuid;
begin
  if p_phone is not null and btrim(p_phone) <> '' then
    v_phone := mawzafin.phone_norm(p_phone);
    if v_phone is null then raise exception 'BAD_PHONE'; end if;
    perform set_config('mawzafin.phone', v_phone, true);
  end if;
  v := mawzafin.sign_in(p_token, p_name, p_create, p_client);
  if coalesce((v->>'ok')::boolean, false) then
    pid := mawzafin._pid(p_token);
    if pid is not null and v_phone is not null then
      update mawzafin.people set phone = v_phone where id = pid
        and not exists (select 1 from mawzafin.people p where p.phone = v_phone and p.id <> pid);
    end if;
    v := v || jsonb_build_object('phone_missing', (select phone is null from mawzafin.people where id = pid));
  end if;
  return v;
end $function$;

alter table mawzafin._support_fn_backup enable row level security;
revoke execute on function mawzafin._area_of(uuid) from public, anon, authenticated;
