-- v68: «الدعم» بقى خيط خاص بين الشخص وصاحب المشروع، مش رسالة في الدردشة العامة.
-- ومفيش أي رقم واتساب شخصي في التطبيق.

create table if not exists mawzafin.support_threads (
  person_id uuid primary key references mawzafin.people(id) on delete cascade,
  last_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table if not exists mawzafin.support_messages (
  id text primary key,
  person_id uuid not null references mawzafin.people(id) on delete cascade,
  from_owner boolean not null default false,
  body text not null,
  created_at timestamptz not null default now(),
  seen_by_owner boolean not null default false,
  seen_by_person boolean not null default false
);
create index if not exists support_messages_person_idx on mawzafin.support_messages (person_id, created_at);

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'support_body_not_blank') then
    alter table mawzafin.support_messages add constraint support_body_not_blank check (length(btrim(body)) > 0);
  end if;
end $$;

alter table mawzafin.support_threads enable row level security;
alter table mawzafin.support_messages enable row level security;
revoke all on mawzafin.support_threads from anon, authenticated;
revoke all on mawzafin.support_messages from anon, authenticated;

-- الشخص يبعت للدعم
create or replace function mawzafin.support_send(p_token text, p_body text)
returns jsonb language plpgsql security definer set search_path = mawzafin as $$
declare pid uuid; v_body text; v_id text;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  v_body := btrim(coalesce(p_body, ''));
  if length(v_body) < 2 then raise exception 'EMPTY'; end if;
  v_id := 'sup-' || substr(md5(random()::text), 1, 10);
  insert into mawzafin.support_messages (id, person_id, from_owner, body)
    values (v_id, pid, false, left(v_body, 1000));
  insert into mawzafin.support_threads (person_id, last_at) values (pid, now())
    on conflict (person_id) do update set last_at = now();
  return jsonb_build_object('ok', true, 'id', v_id);
end $$;
grant execute on function mawzafin.support_send(text, text) to anon, authenticated;

-- الشخص يقرا خيطه هو بس
create or replace function mawzafin.support_thread(p_token text)
returns jsonb language plpgsql security definer set search_path = mawzafin as $$
declare pid uuid;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  update mawzafin.support_messages set seen_by_person = true
   where person_id = pid and from_owner and not seen_by_person;
  return jsonb_build_object('ok', true, 'messages', coalesce((
    select jsonb_agg(jsonb_build_object('id', m.id, 'body', m.body, 'at', m.created_at,
             'support', m.from_owner, 'mine', not m.from_owner) order by m.created_at)
      from mawzafin.support_messages m where m.person_id = pid), '[]'::jsonb));
end $$;
grant execute on function mawzafin.support_thread(text) to anon, authenticated;

-- صاحب المشروع: كل الخيوط اللي فيها رسائل جديدة
create or replace function mawzafin.support_inbox(p_code text)
returns jsonb language plpgsql security definer set search_path = mawzafin, extensions as $$
declare v_ok boolean;
begin
  select exists(select 1 from mawzafin.settings where key = 'owner_code'
                and value = encode(extensions.digest(p_code, 'sha256'), 'hex')) into v_ok;
  if not v_ok then raise exception 'BAD_CODE'; end if;
  return jsonb_build_object('ok', true, 'threads', coalesce((
    select jsonb_agg(jsonb_build_object(
             'person_id', t.person_id,
             'name', coalesce(p.name, 'مجهول'),
             'last', (select left(m.body, 200) from mawzafin.support_messages m
                       where m.person_id = t.person_id order by m.created_at desc limit 1),
             'last_at', t.last_at,
             'from_owner', (select m.from_owner from mawzafin.support_messages m
                             where m.person_id = t.person_id order by m.created_at desc limit 1),
             'unread', (select count(*) from mawzafin.support_messages m
                         where m.person_id = t.person_id and not m.from_owner and not m.seen_by_owner))
           order by t.last_at desc)
      from mawzafin.support_threads t left join mawzafin.people p on p.id = t.person_id), '[]'::jsonb));
end $$;
grant execute on function mawzafin.support_inbox(text) to anon, authenticated;

-- صاحب المشروع يرد في خيط واحد
create or replace function mawzafin.support_reply(p_code text, p_person uuid, p_body text)
returns jsonb language plpgsql security definer set search_path = mawzafin, extensions as $$
declare v_ok boolean; v_body text; v_id text;
begin
  select exists(select 1 from mawzafin.settings where key = 'owner_code'
                and value = encode(extensions.digest(p_code, 'sha256'), 'hex')) into v_ok;
  if not v_ok then raise exception 'BAD_CODE'; end if;
  v_body := btrim(coalesce(p_body, ''));
  if length(v_body) < 2 then raise exception 'EMPTY'; end if;
  v_id := 'sup-' || substr(md5(random()::text), 1, 10);
  insert into mawzafin.support_messages (id, person_id, from_owner, body, seen_by_owner)
    values (v_id, p_person, true, left(v_body, 1000), true);
  insert into mawzafin.support_threads (person_id, last_at) values (p_person, now())
    on conflict (person_id) do update set last_at = now();
  return jsonb_build_object('ok', true, 'id', v_id);
end $$;
grant execute on function mawzafin.support_reply(text, uuid, text) to anon, authenticated;

-- ما تقرا خيط معين => الرسايل بتاعته اتشافت
create or replace function mawzafin.support_seen(p_code text, p_person uuid)
returns jsonb language plpgsql security definer set search_path = mawzafin, extensions as $$
declare v_ok boolean;
begin
  select exists(select 1 from mawzafin.settings where key = 'owner_code'
                and value = encode(extensions.digest(p_code, 'sha256'), 'hex')) into v_ok;
  if not v_ok then raise exception 'BAD_CODE'; end if;
  update mawzafin.support_messages set seen_by_owner = true
   where person_id = p_person and not from_owner and not seen_by_owner;
  return jsonb_build_object('ok', true);
end $$;
grant execute on function mawzafin.support_seen(text, uuid) to anon, authenticated;

notify pgrst, 'reload schema';

select jsonb_build_object(
  'threads_table', to_regclass('mawzafin.support_threads') is not null,
  'messages_table', to_regclass('mawzafin.support_messages') is not null,
  'inbox_has_threads', pg_get_functiondef('mawzafin.support_inbox(text)'::regprocedure) like '%''threads''%'
) as v68;
