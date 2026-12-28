-- v46: «الدعم» in the neighbourhood chat, and a contact route the app can trust.
alter table mawzafin.chat_messages add column if not exists is_support boolean not null default false;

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
    'reviews', (select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'shop_id', r.shop_id, 'author', r.author, 'masked', r.masked, 'stars', r.stars, 'body', r.body, 'reply', r.reply, 'helpful', (select count(*) from mawzafin.review_helpful h where h.review_id = r.id), 'helpful_mine', (select exists(select 1 from mawzafin.review_helpful h where h.review_id = r.id and h.person_id = pid)), 'created_at', r.created_at, 'mine', (r.person_id is not null and r.person_id = pid)) order by r.created_at desc), '[]'::jsonb) from mawzafin.reviews r),
    'complaints', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'target', c.target, 'reason', c.reason, 'body', c.body, 'author', c.author, 'status', c.status, 'reply', c.reply, 'replied_at', c.replied_at, 'created_at', c.created_at, 'mine', (c.person_id is not null and c.person_id = pid)) order by c.created_at desc), '[]'::jsonb) from mawzafin.complaints c),
    'my_suggestions', (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'body', s.body, 'created_at', s.created_at, 'reply', s.reply, 'replied_at', s.replied_at) order by s.created_at desc), '[]'::jsonb) from mawzafin.suggestions s where s.person_id = pid),
    'chat', (select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'author', m.author, 'body', m.body, 'photo_key', m.photo_key, 'lat', m.lat, 'lon', m.lon, 'created_at', m.created_at, 'support', coalesce(m.is_support, false), 'mine', (m.person_id is not null and m.person_id = pid)) order by m.created_at), '[]'::jsonb) from mawzafin.chat_messages m),
    'rides', (select coalesce(jsonb_agg(jsonb_build_object('id', d.id, 'kind', d.kind, 'from_place', d.from_place, 'to_place', d.to_place, 'status', d.status, 'created_at', d.created_at, 'taken_at', d.taken_at, 'mine', (d.created_by is not null and d.created_by = pid), 'driver_mine', (d.driver_id is not null and d.driver_id = pid), 'members', (select count(*) from mawzafin.ride_members rm2 where rm2.ride_id = d.id)) order by d.created_at desc), '[]'::jsonb) from mawzafin.rides d where d.status in ('open', 'taken') or d.created_at > now() - interval '2 days'),
    'ride_members', (select coalesce(jsonb_agg(jsonb_build_object('ride_id', rm.ride_id, 'mine', (rm.person_id = pid))), '[]'::jsonb) from mawzafin.ride_members rm),
    'ride_messages', (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'ride_id', x.ride_id, 'author', x.author, 'body', x.body, 'lat', x.lat, 'lon', x.lon, 'created_at', x.created_at, 'mine', (x.person_id is not null and x.person_id = pid)) order by x.created_at), '[]'::jsonb) from mawzafin.ride_messages x)
  );
end $$;
grant execute on function mawzafin.app_state(text) to anon, authenticated;

-- ---------- what the support desk reads: the last messages, with who wrote them ----------
create or replace function mawzafin.support_inbox(p_code text)
returns jsonb language plpgsql security definer set search_path = mawzafin, extensions as $$
declare v_ok boolean;
begin
  select exists(select 1 from mawzafin.settings where key = 'owner_code'
                and value = encode(extensions.digest(p_code, 'sha256'), 'hex')) into v_ok;
  if not v_ok then raise exception 'BAD_CODE'; end if;
  return jsonb_build_object('ok', true, 'messages', coalesce((
    select jsonb_agg(jsonb_build_object(
             'id', m.id, 'body', m.body, 'at', m.created_at,
             'support', coalesce(m.is_support, false),
             'sender', coalesce(p.name, 'مجهول'),
             'photo', m.photo_key is not null) order by m.created_at)
      from (select * from mawzafin.chat_messages order by created_at desc limit 60) m
      left join mawzafin.people p on p.id = m.person_id), '[]'::jsonb));
end $$;
grant execute on function mawzafin.support_inbox(text) to anon, authenticated;

-- ---------- the support desk answers as «الدعم» ----------
create or replace function mawzafin.support_say(p_code text, p_body text)
returns jsonb language plpgsql security definer set search_path = mawzafin, extensions as $$
declare v_ok boolean; v_body text; v_id text;
begin
  select exists(select 1 from mawzafin.settings where key = 'owner_code'
                and value = encode(extensions.digest(p_code, 'sha256'), 'hex')) into v_ok;
  if not v_ok then raise exception 'BAD_CODE'; end if;
  v_body := btrim(coalesce(p_body, ''));
  if length(v_body) < 2 then raise exception 'EMPTY'; end if;
  v_id := 'msg-' || substr(md5(random()::text), 1, 10);
  insert into mawzafin.chat_messages (id, person_id, author, body, is_support)
    values (v_id, null, 'الدعم', v_body, true);
  return jsonb_build_object('ok', true, 'id', v_id);
end $$;
grant execute on function mawzafin.support_say(text, text) to anon, authenticated;

create or replace function mawzafin.support_delete(p_code text, p_id text)
returns jsonb language plpgsql security definer set search_path = mawzafin, extensions as $$
declare v_ok boolean;
begin
  select exists(select 1 from mawzafin.settings where key = 'owner_code'
                and value = encode(extensions.digest(p_code, 'sha256'), 'hex')) into v_ok;
  if not v_ok then raise exception 'BAD_CODE'; end if;
  delete from mawzafin.chat_messages where id = p_id and is_support;
  if not found then raise exception 'NO_MESSAGE'; end if;
  return jsonb_build_object('ok', true);
end $$;
grant execute on function mawzafin.support_delete(text, text) to anon, authenticated;

notify pgrst, 'reload schema';
select 'v46 done' as step;
