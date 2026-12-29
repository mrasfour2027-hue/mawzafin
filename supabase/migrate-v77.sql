-- v77: صاحب التطبيق يرد في أي محادثة خاصة (dm) مش هو طرف فيها.
-- dm_send: المسموح ليه يبعت هو طرف في المحادثة (a أو b) أو صاحب التطبيق (_is_owner).
-- push_on_dm: لو اللي بعت مش طرف (رسالة المالك) الإشعار يروح للطرفين؛ لو طرف عادي يروح للطرف التاني بس زي الأول.

create or replace function mawzafin.dm_send(p_token text, p_dm text, p_body text)
returns jsonb
language plpgsql
security definer
set search_path to 'mawzafin'
as $function$
declare pid uuid; d mawzafin.chat_dms; v_id text; v_body text;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  select * into d from mawzafin.chat_dms where id = p_dm;
  if d.id is null then raise exception 'NOT_FOUND'; end if;
  if pid is distinct from d.a and pid is distinct from d.b and not mawzafin._is_owner(pid) then raise exception 'NO_ACCESS'; end if;
  v_body := btrim(coalesce(p_body, ''));
  if length(v_body) < 1 then raise exception 'EMPTY'; end if;
  if length(v_body) > 1000 then v_body := left(v_body, 1000); end if;
  v_id := 'dmm-' || replace(gen_random_uuid()::text, '-', '');
  insert into mawzafin.chat_dm_messages (id, dm_id, from_person, body) values (v_id, d.id, pid, v_body);
  update mawzafin.chat_dms set last_at = now() where id = d.id;
  return jsonb_build_object('ok', true, 'id', v_id);
end $function$;

create or replace function mawzafin.push_on_dm()
returns trigger
language plpgsql
security definer
set search_path to 'mawzafin'
as $function$
declare v_peers uuid[]; v_tokens text[]; v_body text;
begin
  begin
    if new.deleted_at is not null then return new; end if;
    select case
             when new.from_person = d.a then array[d.b]
             when new.from_person = d.b then array[d.a]
             else array[d.a, d.b]
           end into v_peers
      from mawzafin.chat_dms d where d.id = new.dm_id;
    if v_peers is null then return new; end if;
    select array_agg(distinct t.fcm_token) into v_tokens
      from mawzafin.push_tokens t join mawzafin.people p on p.id = t.person_id
     where t.person_id = any(v_peers) and p.last_seen > now() - interval '30 days';
    v_body := coalesce(nullif(btrim(coalesce(new.body, '')), ''), 'صورة');
    perform mawzafin.push_send(v_tokens, 'رسالة خاصة جديدة', left(v_body, 90), 'dm:' || new.dm_id);
  exception when others then
    null;
  end;
  return new;
end $function$;
