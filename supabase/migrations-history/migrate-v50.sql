-- v50: the private ask-the-shop threads reach the bell, and the phone.
create or replace function mawzafin.notifications(p_token text)
returns jsonb language plpgsql security definer set search_path = mawzafin as $$
declare pid uuid; v_seen timestamptz; v_items jsonb; v_unread int;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  select seen_at into v_seen from mawzafin.notif_seen where person_id = pid;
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
    select coalesce(max(c.created_at), now() - interval '24 hours') as at
      from mawzafin.chat_messages c where c.person_id = pid
  ),
  items as (
    select 'ride_new'::text as kind, r.id as ref, null::text as shop_id, r.created_at as at,
           'طلب مشوار جديد: ' || r.kind || ' من ' || r.from_place || ' لـ ' || r.to_place as title
      from mawzafin.rides r, has_driven d
     where d.yes and r.status = 'open' and r.created_by is distinct from pid
       and r.created_at > now() - interval '12 hours'
    union all
    select 'ride_message', m.ride_id, null, max(m.created_at),
           case when count(*) = 1 then 'رسالة جديدة في شات المشوار'
                else 'رسائل جديدة في شات المشوار (' || count(*) || ')' end
      from mawzafin.ride_messages m
     where m.ride_id in (select id from my_rides)
       and m.person_id is distinct from pid
       and m.created_at > now() - interval '24 hours'
     group by m.ride_id
    union all
    select 'chat', null, null, max(c.created_at),
           case when count(*) = 1 then 'رسالة جديدة في دردشة منطقتنا'
                else 'رسائل جديدة في دردشة منطقتنا (' || count(*) || ')' end
      from mawzafin.chat_messages c, my_last_chat l
     where c.person_id is distinct from pid
       and c.created_at > l.at
       and c.created_at > now() - interval '24 hours'
     having count(*) > 0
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
    union all
    select 'ask_new', t.id, t.shop_id, max(m.created_at),
           'سؤال جديد على محلك: ' || coalesce(s.name, '')
      from mawzafin.shop_threads t
      join mawzafin.shops s on s.id = t.shop_id
      join mawzafin.shop_messages m on m.thread_id = t.id
     where s.created_by = pid and not m.from_owner and not m.seen_by_owner
     group by t.id, t.shop_id, s.name
    union all
    select 'ask_reply', t.id, t.shop_id, max(m.created_at),
           'رد من المحل على سؤالك'
      from mawzafin.shop_threads t
      join mawzafin.shop_messages m on m.thread_id = t.id
     where t.customer_id = pid and m.from_owner and not m.seen_by_customer
     group by t.id, t.shop_id
  ),
  recent as (select * from items order by at desc limit 25)
  select coalesce(jsonb_agg(jsonb_build_object(
           'kind', kind, 'ref', ref, 'shop', shop_id, 'at', at, 'title', title,
           'unread', at > v_seen) order by at desc), '[]'::jsonb)
    into v_items from recent;

  select count(*) into v_unread
    from jsonb_array_elements(v_items) e where (e->>'unread')::boolean;

  return jsonb_build_object('items', v_items, 'unread', v_unread);
end $$;
grant execute on function mawzafin.notifications(text) to anon, authenticated;
notify pgrst, 'reload schema';
select 'notif grouped v2' as step;


-- a new message in a private thread: the shop hears from the customer, the customer from the shop
create or replace function mawzafin.push_on_ask() returns trigger
language plpgsql security definer set search_path = mawzafin as $$
declare v_tokens text[]; v_customer uuid; v_owner uuid; v_shop text; v_name text;
begin
  select t.customer_id, s.created_by, s.id, s.name into v_customer, v_owner, v_shop, v_name
    from mawzafin.shop_threads t join mawzafin.shops s on s.id = t.shop_id
   where t.id = new.thread_id;
  if v_owner is null then return new; end if;
  if new.from_owner then
    select array_agg(t.fcm_token) into v_tokens from mawzafin.push_tokens t where t.person_id = v_customer;
    perform mawzafin.push_send(v_tokens, 'رد من المحل على سؤالك', left(new.body, 90), 'ask:' || new.thread_id);
  else
    select array_agg(t.fcm_token) into v_tokens from mawzafin.push_tokens t where t.person_id = v_owner;
    perform mawzafin.push_send(v_tokens, 'سؤال جديد على محلك: ' || coalesce(v_name, ''), left(new.body, 90), 'ask:' || new.thread_id);
  end if;
  return new;
end $$;

drop trigger if exists push_ask on mawzafin.shop_messages;
create trigger push_ask after insert on mawzafin.shop_messages for each row execute function mawzafin.push_on_ask();

notify pgrst, 'reload schema';
select 'v50 done' as step;
