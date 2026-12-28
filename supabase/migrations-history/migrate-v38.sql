-- ============================================================
-- v38 — driver side of the ride feature
--   * a ride has a driver, and the server decides who may take it
--   * only the driver can finish it, only the person who asked can cancel it
--   * open requests age out on their own
-- ============================================================

alter table mawzafin.rides add column if not exists driver_id uuid references mawzafin.people(id);
alter table mawzafin.rides add column if not exists taken_at timestamptz;
alter table mawzafin.rides add column if not exists ended_at timestamptz;

-- ---------- take a ride ----------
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
            'واحد من الجيران خد المشوار، وهو معاكم في الشات ده.');
  return jsonb_build_object('ok', true);
end $$;
grant execute on function mawzafin.ride_take(text, text) to anon, authenticated;

-- ---------- the driver finishes the ride ----------
create or replace function mawzafin.ride_done(p_token text, p_ride_id text)
returns jsonb language plpgsql security definer set search_path = mawzafin as $$
declare pid uuid;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  update mawzafin.rides set status = 'done', ended_at = now()
   where id = p_ride_id and driver_id = pid and status = 'taken';
  if not found then raise exception 'NOT_YOURS'; end if;
  insert into mawzafin.ride_messages (id, ride_id, person_id, author, body)
    values ('rm-' || substr(md5(random()::text), 1, 10), p_ride_id, pid, 'مجهول الهوية', 'المشوار خلص.');
  return jsonb_build_object('ok', true);
end $$;
grant execute on function mawzafin.ride_done(text, text) to anon, authenticated;

-- ---------- the person who asked cancels ----------
create or replace function mawzafin.ride_cancel(p_token text, p_ride_id text)
returns jsonb language plpgsql security definer set search_path = mawzafin as $$
declare pid uuid;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  update mawzafin.rides set status = 'cancelled', ended_at = now()
   where id = p_ride_id and created_by = pid and status in ('open', 'taken');
  if not found then raise exception 'NOT_YOURS'; end if;
  insert into mawzafin.ride_messages (id, ride_id, person_id, author, body)
    values ('rm-' || substr(md5(random()::text), 1, 10), p_ride_id, pid, 'مجهول الهوية', 'صاحب المشوار لغى الطلب.');
  return jsonb_build_object('ok', true);
end $$;
grant execute on function mawzafin.ride_cancel(text, text) to anon, authenticated;

-- ---------- the driver's list: no names, no numbers, no pins ----------
create or replace function mawzafin.rides_open(p_token text)
returns jsonb language plpgsql security definer set search_path = mawzafin as $$
declare pid uuid;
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
  ), '[]'::jsonb);
end $$;
grant execute on function mawzafin.rides_open(text) to anon, authenticated;

-- ---------- requests age out on their own ----------
create or replace function mawzafin.rides_expire()
returns int language plpgsql security definer set search_path = mawzafin as $$
declare v_open int; v_taken int;
begin
  update mawzafin.rides set status = 'expired', ended_at = now()
   where status = 'open' and created_at < now() - interval '3 hours';
  get diagnostics v_open = row_count;
  update mawzafin.rides set status = 'expired', ended_at = now()
   where status = 'taken' and taken_at < now() - interval '6 hours';
  get diagnostics v_taken = row_count;
  return v_open + v_taken;
end $$;
grant execute on function mawzafin.rides_expire() to anon, authenticated;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobid) from cron.job where jobname = 'mawzafin-rides-expire';
    perform cron.schedule('mawzafin-rides-expire', '*/10 * * * *', 'select mawzafin.rides_expire();');
  end if;
exception when others then null;
end $$;

-- ---------- the app can no longer change a ride's state through write_rows ----------
-- Creating a request is still the app's job; taking, finishing and cancelling go through the
-- three functions above, so nobody can set a status the server did not decide.
create or replace function mawzafin.write_rows(p_token text, p_table text, p_rows jsonb, p_mode text)
returns jsonb language plpgsql security definer set search_path = mawzafin as $$
declare pid uuid; r jsonb; v_ok boolean; v_lat float8; v_lon float8;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  if p_mode = 'upsert' then
    for r in select * from jsonb_array_elements(coalesce(p_rows, '[]'::jsonb)) loop
      if p_table = 'chat_messages' then
        v_lat := case when (r->>'lat') ~ '^-?[0-9]{1,3}(\.[0-9]+)?$' then (r->>'lat')::float8 end;
        v_lon := case when (r->>'lon') ~ '^-?[0-9]{1,3}(\.[0-9]+)?$' then (r->>'lon')::float8 end;
        if v_lat is not null and abs(v_lat) > 90 then v_lat := null; end if;
        if v_lon is not null and abs(v_lon) > 180 then v_lon := null; end if;
        insert into mawzafin.chat_messages (id, person_id, author, body, photo_key, lat, lon)
        values (r->>'id', pid, 'مجهول الهوية', coalesce(r->>'body',''), nullif(r->>'photo_key',''), v_lat, v_lon)
        on conflict (id) do update set body = excluded.body, photo_key = excluded.photo_key, lat = excluded.lat, lon = excluded.lon where mawzafin.chat_messages.person_id = pid;
      elsif p_table = 'complaints' then
        insert into mawzafin.complaints (id, target, reason, body, author, status, person_id)
        values (r->>'id', coalesce(r->>'target','area'), coalesce(r->>'reason',''), coalesce(r->>'body',''), coalesce(nullif(r->>'author',''), 'anon'), coalesce(r->>'status','open'), pid)
        on conflict (id) do update set status = excluded.status where mawzafin.complaints.person_id = pid;
      elsif p_table = 'reviews' then
        insert into mawzafin.reviews (id, shop_id, person_id, author, masked, stars, body, reply, helpful)
        values (r->>'id', r->>'shop_id', pid, coalesce(nullif(r->>'author',''), 'anon'), coalesce((r->>'masked')::boolean, false), coalesce((r->>'stars')::int, 5), coalesce(r->>'body',''), nullif(r->>'reply',''), 0)
        on conflict (id) do update set body = excluded.body, stars = excluded.stars, masked = excluded.masked where mawzafin.reviews.person_id = pid;
      elsif p_table = 'review_helpful' then
        insert into mawzafin.review_helpful (review_id, person_id)
        values (r->>'review_id', pid) on conflict do nothing;
      elsif p_table = 'follows' then
        insert into mawzafin.follows (shop_id, person_id)
        values (r->>'shop_id', pid) on conflict do nothing;
      elsif p_table = 'rides' then
        insert into mawzafin.rides (id, kind, from_place, to_place, status, created_by)
        values (r->>'id', coalesce(r->>'kind','ride'), coalesce(r->>'from_place',''), coalesce(r->>'to_place',''), 'open', pid)
        on conflict (id) do nothing;
      elsif p_table = 'ride_messages' then
        v_lat := case when (r->>'lat') ~ '^-?[0-9]{1,3}(\.[0-9]+)?$' then (r->>'lat')::float8 end;
        v_lon := case when (r->>'lon') ~ '^-?[0-9]{1,3}(\.[0-9]+)?$' then (r->>'lon')::float8 end;
        if v_lat is not null and abs(v_lat) > 90 then v_lat := null; end if;
        if v_lon is not null and abs(v_lon) > 180 then v_lon := null; end if;
        insert into mawzafin.ride_messages (id, ride_id, person_id, author, body, lat, lon)
        values (r->>'id', r->>'ride_id', pid, 'مجهول الهوية', coalesce(r->>'body',''), v_lat, v_lon)
        on conflict (id) do update set body = excluded.body, lat = excluded.lat, lon = excluded.lon where mawzafin.ride_messages.person_id = pid;
      elsif p_table = 'ride_members' then
        insert into mawzafin.ride_members (ride_id, person_id) values (r->>'ride_id', pid) on conflict do nothing;
      elsif p_table = 'suggestions' then
        insert into mawzafin.suggestions (id, person_id, author, body, likes)
        values (r->>'id', pid, coalesce(nullif(r->>'author',''), 'anon'), coalesce(r->>'body',''), coalesce((r->>'likes')::int, 0))
        on conflict (id) do nothing;
      elsif p_table = 'shops' then
        insert into mawzafin.shops (id, name, category_id, photo_key, open, status_label, hours, closes_at, quote, quote_by, address, phone, about, verified, breakdown, created_by)
        values (r->>'id', coalesce(r->>'name',''), coalesce(r->>'category_id','market'), coalesce(r->>'photo_key','street'), coalesce((r->>'open')::boolean, true), coalesce(r->>'status_label',''), coalesce(r->>'hours',''), coalesce(r->>'closes_at',''), coalesce(r->>'quote',''), coalesce(r->>'quote_by',''), coalesce(r->>'address',''), coalesce(r->>'phone',''), coalesce(r->>'about',''), false, coalesce((select array_agg(x::int) from jsonb_array_elements_text(coalesce(r->'breakdown','[0,0,0,0,0]'::jsonb)) x), '{0,0,0,0,0}'::int[]), pid)
        on conflict (id) do update set name = excluded.name, category_id = excluded.category_id, photo_key = excluded.photo_key, open = excluded.open, status_label = excluded.status_label, hours = excluded.hours, closes_at = excluded.closes_at, address = excluded.address, phone = excluded.phone, about = excluded.about, updated_at = now() where mawzafin.shops.created_by = pid;
      elsif p_table = 'offers' then
        select (created_by = pid) into v_ok from mawzafin.shops where id = r->>'shop_id';
        if v_ok is true then
          insert into mawzafin.offers (id, shop_id, kind, title, terms, active)
          values (r->>'id', r->>'shop_id', coalesce(r->>'kind','special'), coalesce(r->>'title',''), coalesce(r->>'terms',''), coalesce((r->>'active')::boolean, true))
          on conflict (id) do update set title = excluded.title, terms = excluded.terms, active = excluded.active where mawzafin.offers.shop_id = r->>'shop_id';
          if coalesce((r->>'active')::boolean, true) then
            update mawzafin.offers set active = false
             where shop_id = r->>'shop_id' and id <> r->>'id' and active;
          end if;
        end if;
      end if;
    end loop;
  elsif p_mode = 'delete' then
    for r in select * from jsonb_array_elements(coalesce(p_rows, '[]'::jsonb)) loop
      if p_table = 'chat_messages' then delete from mawzafin.chat_messages where id = r->>'id' and person_id = pid;
      elsif p_table = 'complaints' then delete from mawzafin.complaints where id = r->>'id' and person_id = pid;
      elsif p_table = 'reviews' then delete from mawzafin.reviews where id = r->>'id' and person_id = pid;
      elsif p_table = 'rides' then delete from mawzafin.rides where id = r->>'id' and created_by = pid and status = 'open';
      elsif p_table = 'ride_messages' then delete from mawzafin.ride_messages where id = r->>'id' and person_id = pid;
      elsif p_table = 'ride_members' then delete from mawzafin.ride_members where ride_id = r->>'ride_id' and person_id = pid;
      elsif p_table = 'follows' then delete from mawzafin.follows where shop_id = r->>'shop_id' and person_id = pid;
      elsif p_table = 'review_helpful' then delete from mawzafin.review_helpful where review_id = r->>'review_id' and person_id = pid;
      elsif p_table = 'suggestions' then delete from mawzafin.suggestions where id = r->>'id' and person_id = pid;
      elsif p_table = 'offers' then delete from mawzafin.offers where shop_id = r->>'shop_id' and exists (select 1 from mawzafin.shops s where s.id = r->>'shop_id' and s.created_by = pid);
      end if;
    end loop;
  end if;
  return jsonb_build_object('ok', true);
end $$;
grant execute on function mawzafin.write_rows(text, text, jsonb, text) to anon, authenticated;

-- ---------- app_state: who drives what ----------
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
    'chat', (select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'author', m.author, 'body', m.body, 'photo_key', m.photo_key, 'lat', m.lat, 'lon', m.lon, 'created_at', m.created_at, 'mine', (m.person_id is not null and m.person_id = pid)) order by m.created_at), '[]'::jsonb) from mawzafin.chat_messages m),
    'rides', (select coalesce(jsonb_agg(jsonb_build_object('id', d.id, 'kind', d.kind, 'from_place', d.from_place, 'to_place', d.to_place, 'status', d.status, 'created_at', d.created_at, 'taken_at', d.taken_at, 'mine', (d.created_by is not null and d.created_by = pid), 'driver_mine', (d.driver_id is not null and d.driver_id = pid), 'members', (select count(*) from mawzafin.ride_members rm2 where rm2.ride_id = d.id)) order by d.created_at desc), '[]'::jsonb) from mawzafin.rides d where d.status in ('open', 'taken') or d.created_at > now() - interval '2 days'),
    'ride_members', (select coalesce(jsonb_agg(jsonb_build_object('ride_id', rm.ride_id, 'mine', (rm.person_id = pid))), '[]'::jsonb) from mawzafin.ride_members rm),
    'ride_messages', (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'ride_id', x.ride_id, 'author', x.author, 'body', x.body, 'lat', x.lat, 'lon', x.lon, 'created_at', x.created_at, 'mine', (x.person_id is not null and x.person_id = pid)) order by x.created_at), '[]'::jsonb) from mawzafin.ride_messages x)
  );
end $$;
grant execute on function mawzafin.app_state(text) to anon, authenticated;

notify pgrst, 'reload schema';
select 'v38 done' as step;
