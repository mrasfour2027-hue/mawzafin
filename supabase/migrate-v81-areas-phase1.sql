-- v81 (مرحلة ١): المنطقة جوه نفس التطبيق — حي الموظفين (افتراضي) + خورشيد.
-- كل المحتوى الحالي بياخد 'mawzafin' تلقائيًا، فمفيش أي تغيير ظاهر لمستخدمين الموظفين.
-- القراءة بتتفلتر على منطقة الحساب، وصاحب التطبيق بيشوف الكل (أو يختار منطقة).

create table if not exists mawzafin.areas (
  id text primary key,
  label text not null,
  sort int not null default 0,
  active boolean not null default true,
  created_at timestamp with time zone not null default now()
);
alter table mawzafin.areas enable row level security;

insert into mawzafin.areas (id, label, sort) values
  ('mawzafin', 'حي الموظفين', 1),
  ('khorshid', 'خورشيد', 2)
on conflict (id) do update set label = excluded.label, sort = excluded.sort;

-- منطقة الحساب
alter table mawzafin.people add column if not exists area text not null default 'mawzafin';

-- منطقة المحتوى
alter table mawzafin.shops add column if not exists area text not null default 'mawzafin';
alter table mawzafin.chat_messages add column if not exists area text not null default 'mawzafin';
alter table mawzafin.complaints add column if not exists area text not null default 'mawzafin';
alter table mawzafin.rides add column if not exists area text not null default 'mawzafin';
alter table mawzafin.registrations add column if not exists area text not null default 'mawzafin';
alter table mawzafin.drivers add column if not exists area text not null default 'mawzafin';
alter table mawzafin.market_ads add column if not exists area text not null default 'mawzafin';
alter table mawzafin.market_asks add column if not exists area text not null default 'mawzafin';
alter table mawzafin.daily_prices add column if not exists area text not null default 'mawzafin';
alter table mawzafin.suggestions add column if not exists area text not null default 'mawzafin';

create index if not exists shops_area_idx on mawzafin.shops (area);
create index if not exists chat_messages_area_idx on mawzafin.chat_messages (area, created_at);
create index if not exists rides_area_idx on mawzafin.rides (area);

-- اختيار المنطقة (مرة واحدة، ويمكن تغييرها)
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
  update mawzafin.people set area = v_area where id = pid;
  return jsonb_build_object('ok', true, 'area', v_area);
end $function$
;

create or replace function mawzafin.area_get(p_token text)
returns jsonb
language plpgsql
security definer
set search_path to 'mawzafin'
as $function$
declare pid uuid; v_area text;
begin
  pid := mawzafin._pid(p_token);
  v_area := coalesce((select p.area from mawzafin.people p where p.id = pid), 'mawzafin');
  return jsonb_build_object(
    'area', v_area,
    'areas', (select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'label', a.label) order by a.sort), '[]'::jsonb)
              from mawzafin.areas a where a.active)
  );
end $function$
;

grant execute on function mawzafin.area_set(p_token text, p_area text) to anon, authenticated, service_role;
grant execute on function mawzafin.area_get(p_token text) to anon, authenticated, service_role;

-- القراءة: نفس الحالة بالحرف، بس مفلترة على المنطقة.
-- صاحب التطبيق: p_area لو اتبعتت، وإلا الكل. غير صاحب التطبيق: منطقة حسابه بس.
create or replace function mawzafin.app_state_impl(p_token text, p_area text default null)
returns jsonb
language plpgsql
security definer
set search_path to 'mawzafin'
as $function$
declare pid uuid; v_owner boolean; v_area text;
begin
  pid := mawzafin._pid(p_token); /* heartbeat */ if pid is not null then update mawzafin.people set last_seen = now() where id = pid; end if;
  v_owner := coalesce((select o.is_owner from mawzafin.people o where o.id = pid), false);
  v_area := coalesce((select p.area from mawzafin.people p where p.id = pid), 'mawzafin');
  -- صاحب التطبيق يقدر يبص على منطقة معيّنة، أو على الكل لو مفيش p_area
  if v_owner and p_area is not null and p_area <> '' then v_area := p_area; end if;
  return jsonb_build_object(
    'is_owner', v_owner,
    'my_area', v_area,
    'area_filter', case when v_owner and (p_area is null or p_area = '') then null else v_area end,
    'areas', (select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'label', a.label) order by a.sort), '[]'::jsonb)
              from mawzafin.areas a where a.active),
    'stats', (select jsonb_build_object('registered', case when v_owner then count(*) else null end, 'active_now', count(*) filter (where last_seen > now() - interval '15 minutes')) from mawzafin.people),
    'categories', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'label', c.label, 'color', c.color, 'icon', c.icon, 'sort', c.sort) order by c.sort), '[]'::jsonb) from mawzafin.categories c),
    'shops', (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'name', s.name, 'category_id', s.category_id, 'photo_key', s.photo_key, 'open', s.open, 'status_label', s.status_label, 'hours', s.hours, 'closes_at', s.closes_at, 'quote', s.quote, 'quote_by', s.quote_by, 'address', s.address, 'phone', s.phone, 'about', s.about, 'verified', s.verified, 'breakdown', s.breakdown, 'area', s.area, 'created_at', s.updated_at, 'mine', (s.created_by is not null and s.created_by = pid)) order by s.updated_at desc), '[]'::jsonb) from mawzafin.shops s where (v_owner and (p_area is null or p_area = '')) or s.area = v_area),
    'offers', (select coalesce(jsonb_agg(jsonb_build_object('id', o.id, 'shop_id', o.shop_id, 'kind', o.kind, 'title', o.title, 'terms', o.terms, 'active', o.active)), '[]'::jsonb) from mawzafin.offers o join mawzafin.shops s on s.id = o.shop_id where (v_owner and (p_area is null or p_area = '')) or s.area = v_area),
    'follows', (select coalesce(jsonb_agg(f.shop_id), '[]'::jsonb) from mawzafin.follows f where f.person_id = pid),
    'reviews', (select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'shop_id', r.shop_id, 'author', case when v_owner then r.author else 'مجهول الهوية' end, 'masked', (not v_owner), 'stars', r.stars, 'body', r.body, 'reply', r.reply, 'helpful', (select count(*) from mawzafin.review_helpful h where h.review_id = r.id), 'helpful_mine', (select exists(select 1 from mawzafin.review_helpful h where h.review_id = r.id and h.person_id = pid)), 'created_at', r.created_at, 'mine', (r.person_id is not null and r.person_id = pid)) order by r.created_at desc), '[]'::jsonb) from mawzafin.reviews r join mawzafin.shops s on s.id = r.shop_id where (v_owner and (p_area is null or p_area = '')) or s.area = v_area),
    'complaints', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'target', c.target, 'reason', c.reason, 'body', c.body, 'author', case when v_owner then c.author else 'مجهول الهوية' end, 'status', c.status, 'reply', c.reply, 'replied_at', c.replied_at, 'created_at', c.created_at, 'mine', (c.person_id is not null and c.person_id = pid)) order by c.created_at desc), '[]'::jsonb) from mawzafin.complaints c where (v_owner and (p_area is null or p_area = '')) or c.area = v_area),
    'my_suggestions', (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'body', s.body, 'created_at', s.created_at, 'reply', s.reply, 'replied_at', s.replied_at) order by s.created_at desc), '[]'::jsonb) from mawzafin.suggestions s where s.person_id = pid),
    -- آخر ١٥٠ رسالة بس (نفس سقف اللايف)، والترتيب النهائي من الأقدم للأحدث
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
end $function$
;

create or replace function mawzafin.app_state(p_token text, p_area text default null)
returns jsonb
language sql
security definer
set search_path to 'mawzafin'
as $function$
  select case
    when (r -> 'stats' ->> 'registered') is null then r
    else jsonb_set(r, '{stats,registered}',
      to_jsonb(greatest(0, (r -> 'stats' ->> 'registered')::int
        - (select count(*)::int from mawzafin.people p where p.name = 'مساعد الموظفين' and p.token_hash is null))))
  end
  from mawzafin.app_state_impl(p_token, p_area) as r;
$function$
;

grant execute on function mawzafin.app_state(p_token text, p_area text) to anon, authenticated, service_role;
grant execute on function mawzafin.app_state_impl(p_token text, p_area text) to anon, authenticated, service_role;
