-- ============================================================
-- v42 — in-app notifications
--   one function answers both the list and the unread count
-- ============================================================

-- when a shop owner answers a review, the person needs a time for that answer
alter table mawzafin.reviews add column if not exists replied_at timestamptz;

create or replace function mawzafin.reviews_stamp_reply() returns trigger
language plpgsql as $$
begin
  if new.reply is not null and new.reply is distinct from old.reply then
    new.replied_at := now();
  end if;
  return new;
end $$;

drop trigger if exists reviews_stamp_reply on mawzafin.reviews;
create trigger reviews_stamp_reply before update on mawzafin.reviews
for each row execute function mawzafin.reviews_stamp_reply();

-- what this person has already seen
create table if not exists mawzafin.notif_seen (
  person_id uuid primary key references mawzafin.people(id) on delete cascade,
  seen_at timestamptz not null default now()
);
alter table mawzafin.notif_seen enable row level security;
revoke all on mawzafin.notif_seen from anon, authenticated;

create or replace function mawzafin.notifications(p_token text)
returns jsonb language plpgsql security definer set search_path = mawzafin as $$
declare pid uuid; v_seen timestamptz; v_items jsonb; v_unread int;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  select seen_at into v_seen from mawzafin.notif_seen where person_id = pid;
  -- a person who has never opened the list starts with nothing unread
  if v_seen is null then
    insert into mawzafin.notif_seen (person_id, seen_at) values (pid, now())
      on conflict (person_id) do nothing;
    v_seen := now();
  end if;

  with my_rides as (
    select r.id from mawzafin.rides r
     where r.created_by = pid or r.driver_id = pid
        or exists (select 1 from mawzafin.ride_members m where m.ride_id = r.id and m.person_id = pid)
  ),
  has_driven as (
    select exists(select 1 from mawzafin.rides r where r.driver_id = pid) as yes
  ),
  my_last_chat as (
    select coalesce(max(c.created_at), now() - interval '30 days') as at
      from mawzafin.chat_messages c where c.person_id = pid
  ),
  items as (
    select 'ride_new'::text as kind, r.id as ref, null::text as shop_id, r.created_at as at,
           'طلب مشوار جديد: ' || r.kind || ' من ' || r.from_place || ' لـ ' || r.to_place as title
      from mawzafin.rides r, has_driven d
     where d.yes and r.status = 'open' and r.created_by is distinct from pid
       and r.created_at > now() - interval '12 hours'
    union all
    select 'ride_message', m.ride_id, null, m.created_at,
           'رسالة جديدة في شات المشوار'
      from mawzafin.ride_messages m
     where m.ride_id in (select id from my_rides)
       and m.person_id is distinct from pid
       and m.created_at > now() - interval '2 days'
    union all
    select 'chat', c.id, null, c.created_at,
           'رسالة جديدة في دردشة منطقتنا'
      from mawzafin.chat_messages c, my_last_chat l
     where c.person_id is distinct from pid
       and c.created_at > l.at
    union all
    select 'shop_review', rv.id, s.id, rv.created_at,
           'تقييم جديد على محلك: ' || s.name
      from mawzafin.reviews rv join mawzafin.shops s on s.id = rv.shop_id
     where s.created_by = pid and rv.person_id is distinct from pid
    union all
    select 'review_reply', rv.id, rv.shop_id, coalesce(rv.replied_at, rv.created_at),
           'رد جديد على تقييمك'
      from mawzafin.reviews rv
     where rv.person_id = pid and rv.reply is not null
  ),
  recent as (
    select * from items order by at desc limit 40
  )
  select coalesce(jsonb_agg(jsonb_build_object(
           'kind', kind, 'ref', ref, 'shop', shop_id, 'at', at, 'title', title,
           'unread', at > v_seen) order by at desc), '[]'::jsonb)
    into v_items
    from recent;

  select count(*) into v_unread
    from jsonb_array_elements(v_items) e where (e->>'unread')::boolean;

  return jsonb_build_object('items', v_items, 'unread', v_unread);
end $$;
grant execute on function mawzafin.notifications(text) to anon, authenticated;

create or replace function mawzafin.notifications_seen(p_token text)
returns jsonb language plpgsql security definer set search_path = mawzafin as $$
declare pid uuid;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  insert into mawzafin.notif_seen (person_id, seen_at) values (pid, now())
    on conflict (person_id) do update set seen_at = now();
  return jsonb_build_object('ok', true);
end $$;
grant execute on function mawzafin.notifications_seen(text) to anon, authenticated;

notify pgrst, 'reload schema';
select 'v42 done' as step;
