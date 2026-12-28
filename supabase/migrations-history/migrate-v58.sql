-- v58: طلب المشوار يعيش نص ساعة بس — على السيرفر (حذف) وعلى القراءة (اختفاء فوري).

-- 1) القراءة: اللي عدى عليه النافذة ميبانش أصلاً، والشات المرتبط بيه كذلك.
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
    'rides', (select coalesce(jsonb_agg(jsonb_build_object('id', d.id, 'kind', d.kind, 'from_place', d.from_place, 'to_place', d.to_place, 'status', d.status, 'created_at', d.created_at, 'taken_at', d.taken_at, 'mine', (d.created_by is not null and d.created_by = pid), 'driver_mine', (d.driver_id is not null and d.driver_id = pid), 'members', (select count(*) from mawzafin.ride_members rm2 where rm2.ride_id = d.id)) order by d.created_at desc), '[]'::jsonb) from mawzafin.rides d where mawzafin.ride_live(d.id)),
    'ride_members', (select coalesce(jsonb_agg(jsonb_build_object('ride_id', rm.ride_id, 'mine', (rm.person_id = pid))), '[]'::jsonb) from mawzafin.ride_members rm where mawzafin.ride_live(rm.ride_id)),
    'ride_messages', (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'ride_id', x.ride_id, 'author', x.author, 'body', x.body, 'lat', x.lat, 'lon', x.lon, 'created_at', x.created_at, 'mine', (x.person_id is not null and x.person_id = pid)) order by x.created_at), '[]'::jsonb) from mawzafin.ride_messages x where mawzafin.ride_live(x.ride_id))
  );
end $$;
grant execute on function mawzafin.app_state(text) to anon, authenticated;

-- 2) قاعدة واحدة: هل الطلب ده لسه عايش؟ (نص ساعة من لحظة الطلب، أو من لحظة الاستلام لو حد استلمه)
create or replace function mawzafin.ride_live(p_ride_id text)
returns boolean language sql stable security definer set search_path = mawzafin as $$
  select exists (
    select 1 from mawzafin.rides d
     where d.id = p_ride_id
       and d.status in ('open', 'taken')
       and coalesce(case when d.status = 'taken' then d.taken_at end, d.created_at) > now() - mawzafin.ride_window()
  )
$$;

-- 3) التنضيف: الطلبات اللي عدى عليها النافذة بتتحذف من السيرفر (والشات بتاعها معاها).
create or replace function mawzafin.rides_expire()
returns integer language plpgsql security definer set search_path = mawzafin as $$
declare v int;
begin
  delete from mawzafin.rides d
   where coalesce(case when d.status = 'taken' then d.taken_at end, d.created_at) < now() - mawzafin.ride_window()
     and d.status in ('open', 'taken', 'done', 'cancelled', 'expired');
  get diagnostics v = row_count;
  return v;
end $$;

-- 4) كل دقيقة، مش كل عشر دقايق.
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobid) from cron.job where jobname = 'mawzafin-rides-expire';
    perform cron.schedule('mawzafin-rides-expire', '* * * * *', 'select mawzafin.rides_expire();');
  end if;
end $$;

notify pgrst, 'reload schema';

-- 5) نضّف القديم دلوقتي، ووريني الأرقام قبل/بعد
select count(*) as rides_before,
       count(*) filter (where status = 'open') as open_before,
       count(*) filter (where status = 'taken') as taken_before,
       count(*) filter (where status not in ('open','taken')) as finished_before
from mawzafin.rides;

select mawzafin.rides_expire() as deleted_now;

select count(*) as rides_after, count(*) filter (where status = 'open') as open_after from mawzafin.rides;
select count(*) as ride_messages_after from mawzafin.ride_messages;
select jobname, schedule, active from cron.job where jobname = 'mawzafin-rides-expire';
