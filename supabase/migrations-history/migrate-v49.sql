-- v49: a private thread between one customer and one shop. Only those two can read it.
create table if not exists mawzafin.shop_threads (
  id text primary key,
  shop_id text not null references mawzafin.shops(id) on delete cascade,
  customer_id uuid not null references mawzafin.people(id) on delete cascade,
  created_at timestamptz not null default now(),
  last_at timestamptz not null default now(),
  unique (shop_id, customer_id)
);
create table if not exists mawzafin.shop_messages (
  id text primary key,
  thread_id text not null references mawzafin.shop_threads(id) on delete cascade,
  from_person uuid references mawzafin.people(id) on delete set null,
  from_owner boolean not null default false,
  body text not null,
  created_at timestamptz not null default now(),
  seen_by_customer boolean not null default false,
  seen_by_owner boolean not null default false
);
create index if not exists shop_messages_thread_idx on mawzafin.shop_messages (thread_id, created_at);
alter table mawzafin.shop_threads enable row level security;
alter table mawzafin.shop_messages enable row level security;
revoke all on mawzafin.shop_threads from anon, authenticated;
revoke all on mawzafin.shop_messages from anon, authenticated;

create or replace function mawzafin.ask_start(p_token text, p_shop_id text)
returns jsonb language plpgsql security definer set search_path = mawzafin as $$
declare pid uuid; v_owner uuid; v_id text;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  select created_by into v_owner from mawzafin.shops where id = p_shop_id;
  if not found then raise exception 'NO_SHOP'; end if;
  if v_owner = pid then raise exception 'OWN_SHOP'; end if;
  select id into v_id from mawzafin.shop_threads where shop_id = p_shop_id and customer_id = pid;
  if v_id is null then
    v_id := 'ask-' || substr(md5(random()::text), 1, 10);
    insert into mawzafin.shop_threads (id, shop_id, customer_id) values (v_id, p_shop_id, pid);
  end if;
  return jsonb_build_object('ok', true, 'thread', v_id);
end $$;
grant execute on function mawzafin.ask_start(text, text) to anon, authenticated;

create or replace function mawzafin.ask_send(p_token text, p_thread_id text, p_body text)
returns jsonb language plpgsql security definer set search_path = mawzafin as $$
declare pid uuid; v_body text; v_id text; v_owner boolean; v_row mawzafin.shop_threads;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  select * into v_row from mawzafin.shop_threads t where t.id = p_thread_id;
  if not found then raise exception 'NO_THREAD'; end if;
  select coalesce(s.created_by = pid, false) into v_owner from mawzafin.shops s where s.id = v_row.shop_id;
  if v_row.customer_id <> pid and not v_owner then raise exception 'NOT_YOURS'; end if;
  v_body := btrim(coalesce(p_body, ''));
  if length(v_body) < 1 then raise exception 'EMPTY'; end if;
  v_id := 'askm-' || substr(md5(random()::text), 1, 10);
  insert into mawzafin.shop_messages (id, thread_id, from_person, from_owner, body, seen_by_customer, seen_by_owner)
    values (v_id, p_thread_id, pid, v_owner, left(v_body, 1000), v_owner, not v_owner);
  update mawzafin.shop_threads set last_at = now() where id = p_thread_id;
  return jsonb_build_object('ok', true, 'id', v_id);
end $$;
grant execute on function mawzafin.ask_send(text, text, text) to anon, authenticated;

create or replace function mawzafin.ask_thread(p_token text, p_thread_id text)
returns jsonb language plpgsql security definer set search_path = mawzafin as $$
declare pid uuid; v_row mawzafin.shop_threads; v_owner boolean;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  select * into v_row from mawzafin.shop_threads t where t.id = p_thread_id;
  if not found then raise exception 'NO_THREAD'; end if;
  select coalesce(s.created_by = pid, false) into v_owner from mawzafin.shops s where s.id = v_row.shop_id;
  if v_row.customer_id <> pid and not v_owner then raise exception 'NOT_YOURS'; end if;
  if v_owner then
    update mawzafin.shop_messages set seen_by_owner = true where thread_id = p_thread_id and not from_owner;
  else
    update mawzafin.shop_messages set seen_by_customer = true where thread_id = p_thread_id and from_owner;
  end if;
  return jsonb_build_object('ok', true, 'owner', v_owner, 'shop', v_row.shop_id,
    'messages', coalesce((
      select jsonb_agg(jsonb_build_object('id', m.id, 'mine', m.from_person = pid, 'owner', m.from_owner,
                                          'body', m.body, 'at', m.created_at) order by m.created_at)
        from mawzafin.shop_messages m where m.thread_id = p_thread_id), '[]'::jsonb));
end $$;
grant execute on function mawzafin.ask_thread(text, text) to anon, authenticated;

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

notify pgrst, 'reload schema';
select 'v49 done' as step;
