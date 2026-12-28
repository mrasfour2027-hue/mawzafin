-- v48: phone pushes for the same five events as the bell. The sender is the
-- push-send edge function; it holds the Firebase key, the database only holds tokens.
create extension if not exists pg_net;

create or replace function mawzafin.push_send(p_tokens text[], p_title text, p_body text, p_route text)
returns void language plpgsql security definer set search_path = mawzafin as $$
begin
  if p_tokens is null or array_length(p_tokens, 1) is null then return; end if;
  perform net.http_post(
    url := 'https://umzqomxicvgaztnfdnqv.supabase.co/functions/v1/push-send',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer YOUR-PUBLISHABLE-KEY',
      'x-push-secret', 'f3005168b1a7abc4ebd58c886b5d6582b6354bc69a114cec'),
    body := jsonb_build_object('tokens', to_jsonb(p_tokens), 'title', p_title, 'body', p_body, 'route', p_route),
    timeout_milliseconds := 5000);
end $$;
revoke all on function mawzafin.push_send(text[], text, text, text) from anon, authenticated;

-- a new open ride request: the people who have driven before
create or replace function mawzafin.push_on_ride() returns trigger
language plpgsql security definer set search_path = mawzafin as $$
declare v_tokens text[];
begin
  if new.status <> 'open' then return new; end if;
  select array_agg(distinct t.fcm_token) into v_tokens
    from mawzafin.push_tokens t
   where t.person_id in (select r.driver_id from mawzafin.rides r where r.driver_id is not null)
     and t.person_id is distinct from new.created_by;
  perform mawzafin.push_send(v_tokens, 'طلب مشوار جديد: ' || new.kind || ' من ' || new.from_place || ' لـ ' || new.to_place,
                             'افتح التطبيق تشوف الطلب وتستلمه', 'home');
  return new;
end $$;

-- a message inside a ride chat
create or replace function mawzafin.push_on_ride_message() returns trigger
language plpgsql security definer set search_path = mawzafin as $$
declare v_tokens text[];
begin
  select array_agg(distinct t.fcm_token) into v_tokens
    from mawzafin.push_tokens t
   where t.person_id in (
     select r.created_by from mawzafin.rides r where r.id = new.ride_id
     union select r.driver_id from mawzafin.rides r where r.id = new.ride_id and r.driver_id is not null
     union select m.person_id from mawzafin.ride_members m where m.ride_id = new.ride_id and m.person_id is not null)
     and t.person_id is distinct from new.person_id;
  perform mawzafin.push_send(v_tokens, 'رسالة جديدة في شات المشوار', left(new.body, 90), 'ride:' || new.ride_id);
  return new;
end $$;

-- the neighbourhood chat: everyone with a phone, except the writer
create or replace function mawzafin.push_on_chat() returns trigger
language plpgsql security definer set search_path = mawzafin as $$
declare v_tokens text[];
begin
  if coalesce(new.is_support, false) then return new; end if;
  select array_agg(distinct t.fcm_token) into v_tokens
    from mawzafin.push_tokens t join mawzafin.people p on p.id = t.person_id
   where t.person_id is distinct from new.person_id
     and p.last_seen > now() - interval '30 days';
  perform mawzafin.push_send(v_tokens, 'رسالة جديدة في دردشة منطقتنا', left(new.body, 90), 'chat');
  return new;
end $$;

-- a new review on a shop its owner has
create or replace function mawzafin.push_on_review() returns trigger
language plpgsql security definer set search_path = mawzafin as $$
declare v_tokens text[]; v_owner uuid; v_name text;
begin
  select s.created_by, s.name into v_owner, v_name from mawzafin.shops s where s.id = new.shop_id;
  if v_owner is null or v_owner = new.person_id then return new; end if;
  select array_agg(t.fcm_token) into v_tokens from mawzafin.push_tokens t where t.person_id = v_owner;
  perform mawzafin.push_send(v_tokens, 'تقييم جديد على محلك: ' || coalesce(v_name, ''), left(coalesce(new.body, ''), 90), 'shop:' || new.shop_id);
  return new;
end $$;

-- the owner answered a review
create or replace function mawzafin.push_on_review_reply() returns trigger
language plpgsql security definer set search_path = mawzafin as $$
declare v_tokens text[];
begin
  if new.reply is null or new.reply = '' then return new; end if;
  if tg_op = 'UPDATE' and new.reply is not distinct from old.reply then return new; end if;
  if new.person_id is null then return new; end if;
  select array_agg(t.fcm_token) into v_tokens from mawzafin.push_tokens t where t.person_id = new.person_id;
  perform mawzafin.push_send(v_tokens, 'رد جديد على تقييمك', left(new.reply, 90), 'shop:' || new.shop_id);
  return new;
end $$;

drop trigger if exists push_ride on mawzafin.rides;
create trigger push_ride after insert on mawzafin.rides for each row execute function mawzafin.push_on_ride();
drop trigger if exists push_ride_message on mawzafin.ride_messages;
create trigger push_ride_message after insert on mawzafin.ride_messages for each row execute function mawzafin.push_on_ride_message();
drop trigger if exists push_chat on mawzafin.chat_messages;
create trigger push_chat after insert on mawzafin.chat_messages for each row execute function mawzafin.push_on_chat();
drop trigger if exists push_review on mawzafin.reviews;
create trigger push_review after insert on mawzafin.reviews for each row execute function mawzafin.push_on_review();
drop trigger if exists push_review_reply on mawzafin.reviews;
create trigger push_review_reply after update on mawzafin.reviews for each row execute function mawzafin.push_on_review_reply();

select 'v48 done' as step;
