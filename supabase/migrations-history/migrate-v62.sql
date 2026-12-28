-- v62: الأسماء ترجع زي الأول، لكن اللي يشوفها هو صاحب المشروع بس.
-- المستخدم العادي بيفضل يشوف «مجهول الهوية» زي قبل v60.

create or replace function mawzafin.app_state(p_token text)
returns jsonb
language plpgsql security definer set search_path = mawzafin as $$
declare pid uuid; v_owner boolean;
begin
  pid := mawzafin._pid(p_token);
  v_owner := coalesce((select o.is_owner from mawzafin.people o where o.id = pid), false);
  return jsonb_build_object(
    'is_owner', v_owner,
    'stats', (select jsonb_build_object('registered', case when v_owner then count(*) else null end, 'active_now', count(*) filter (where last_seen > now() - interval '15 minutes')) from mawzafin.people),
    'categories', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'label', c.label, 'color', c.color, 'icon', c.icon, 'sort', c.sort) order by c.sort), '[]'::jsonb) from mawzafin.categories c),
    'shops', (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'name', s.name, 'category_id', s.category_id, 'photo_key', s.photo_key, 'open', s.open, 'status_label', s.status_label, 'hours', s.hours, 'closes_at', s.closes_at, 'quote', s.quote, 'quote_by', s.quote_by, 'address', s.address, 'phone', s.phone, 'about', s.about, 'verified', s.verified, 'breakdown', s.breakdown, 'created_at', s.updated_at, 'mine', (s.created_by is not null and s.created_by = pid)) order by s.updated_at desc), '[]'::jsonb) from mawzafin.shops s),
    'offers', (select coalesce(jsonb_agg(jsonb_build_object('id', o.id, 'shop_id', o.shop_id, 'kind', o.kind, 'title', o.title, 'terms', o.terms, 'active', o.active)), '[]'::jsonb) from mawzafin.offers o),
    'follows', (select coalesce(jsonb_agg(f.shop_id), '[]'::jsonb) from mawzafin.follows f where f.person_id = pid),
    'reviews', (select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'shop_id', r.shop_id, 'author', case when v_owner then r.author else 'مجهول الهوية' end, 'masked', (not v_owner), 'stars', r.stars, 'body', r.body, 'reply', r.reply, 'helpful', (select count(*) from mawzafin.review_helpful h where h.review_id = r.id), 'helpful_mine', (select exists(select 1 from mawzafin.review_helpful h where h.review_id = r.id and h.person_id = pid)), 'created_at', r.created_at, 'mine', (r.person_id is not null and r.person_id = pid)) order by r.created_at desc), '[]'::jsonb) from mawzafin.reviews r),
    'complaints', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'target', c.target, 'reason', c.reason, 'body', c.body, 'author', case when v_owner then c.author else 'مجهول الهوية' end, 'status', c.status, 'reply', c.reply, 'replied_at', c.replied_at, 'created_at', c.created_at, 'mine', (c.person_id is not null and c.person_id = pid)) order by c.created_at desc), '[]'::jsonb) from mawzafin.complaints c),
    'my_suggestions', (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'body', s.body, 'created_at', s.created_at, 'reply', s.reply, 'replied_at', s.replied_at) order by s.created_at desc), '[]'::jsonb) from mawzafin.suggestions s where s.person_id = pid),
    'chat', (select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'author', case when m.is_support then 'الدعم' when m.person_id = pid then 'أنت' else 'مجهول الهوية' end, 'body', m.body, 'photo_key', m.photo_key, 'lat', m.lat, 'lon', m.lon, 'created_at', m.created_at, 'support', coalesce(m.is_support, false), 'mine', (m.person_id is not null and m.person_id = pid)) order by m.created_at), '[]'::jsonb) from mawzafin.chat_messages m),
    'rides', (select coalesce(jsonb_agg(jsonb_build_object('id', d.id, 'kind', d.kind, 'from_place', d.from_place, 'to_place', d.to_place, 'status', d.status, 'created_at', d.created_at, 'taken_at', d.taken_at, 'mine', (d.created_by is not null and d.created_by = pid), 'driver_mine', (d.driver_id is not null and d.driver_id = pid), 'members', (select count(*) from mawzafin.ride_members rm2 where rm2.ride_id = d.id)) order by d.created_at desc), '[]'::jsonb) from mawzafin.rides d where mawzafin.ride_live(d.id)),
    'ride_members', (select coalesce(jsonb_agg(jsonb_build_object('ride_id', rm.ride_id, 'mine', (rm.person_id = pid))), '[]'::jsonb) from mawzafin.ride_members rm where mawzafin.ride_live(rm.ride_id)),
    'ride_messages', (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'ride_id', x.ride_id, 'author', case when x.person_id = pid then 'أنت' else 'مجهول الهوية' end, 'body', x.body, 'lat', x.lat, 'lon', x.lon, 'created_at', x.created_at, 'mine', (x.person_id is not null and x.person_id = pid)) order by x.created_at), '[]'::jsonb) from mawzafin.ride_messages x where mawzafin.ride_live(x.ride_id))
  );
end $$;
grant execute on function mawzafin.app_state(text) to anon, authenticated;

-- محادثات المحل: صاحب المحل يشوف اسم العميل زي الأول.
create or replace function mawzafin.ask_inbox(p_token text)
returns jsonb language plpgsql security definer set search_path = mawzafin as $$
declare pid uuid;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  return jsonb_build_object(
    'mine', coalesce((
      select jsonb_agg(jsonb_build_object('id', t.id, 'shop', s.name, 'shop_id', s.id,
               'last', (select left(m.body, 90) from mawzafin.shop_messages m where m.thread_id = t.id order by m.created_at desc limit 1),
               'at', t.last_at,
               'unread', (select count(*) from mawzafin.shop_messages m where m.thread_id = t.id and m.from_owner and not m.seen_by_customer))
             order by t.last_at desc)
        from mawzafin.shop_threads t join mawzafin.shops s on s.id = t.shop_id
       where t.customer_id = pid), '[]'::jsonb),
    'shop', coalesce((
      select jsonb_agg(jsonb_build_object('id', t.id, 'shop', s.name, 'shop_id', s.id,
               'person', coalesce(p.name, 'جار'),
               'last', (select left(m.body, 90) from mawzafin.shop_messages m where m.thread_id = t.id order by m.created_at desc limit 1),
               'at', t.last_at,
               'unread', (select count(*) from mawzafin.shop_messages m where m.thread_id = t.id and not m.from_owner and not m.seen_by_owner))
             order by t.last_at desc)
        from mawzafin.shop_threads t
        join mawzafin.shops s on s.id = t.shop_id
        join mawzafin.people p on p.id = t.customer_id
       where s.created_by = pid), '[]'::jsonb));
end $$;
grant execute on function mawzafin.ask_inbox(text) to anon, authenticated;

-- تبويب «المسجلين»: الأسماء رجعت زي الأول.
drop function if exists mawzafin.registered_people(text);
create or replace function mawzafin.registered_people(p_token text)
returns jsonb language plpgsql security definer set search_path = mawzafin as $$
declare pid uuid;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  if not coalesce((select o.is_owner from mawzafin.people o where o.id = pid), false) then
    raise exception 'NOT_OWNER';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('name', p.name, 'created_at', p.created_at) order by p.created_at desc)
    from mawzafin.people p), '[]'::jsonb);
end $$;
grant execute on function mawzafin.registered_people(text) to anon, authenticated;

notify pgrst, 'reload schema';

select jsonb_build_object(
  'owner_sees_names', (select pg_get_functiondef('mawzafin.app_state(text)'::regprocedure) like '%case when v_owner then r.author%'),
  'ask_has_person_name', (select pg_get_functiondef('mawzafin.ask_inbox(text)'::regprocedure) like '%coalesce(p.name%'),
  'registered_has_names', (select pg_get_functiondef('mawzafin.registered_people(text)'::regprocedure) like '%''name'', p.name%')
) as v62;
