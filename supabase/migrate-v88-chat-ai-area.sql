-- v88: رد المساعد الآلي بيتسجّل على منطقة الرسالة، مش على منطقة صف البوت
--
-- كان `chat_ai_say` بيكتب رد البوت من غير `area`، فـtrigger `stamp_area` بياخد
-- منطقة صف البوت (الموظفين) — يعني رسالة خورشيد كان ردها بيتسجّل في الموظفين،
-- واللي في خورشيد بيشوف رسالته من غير رد.
--
-- الإصلاح: الدالة بقت تاخد `p_message_id` اختياري وتاخد منطقة الرسالة اللي بترد عليها،
-- ولو مفيش، بتاخد منطقة آخر رسالة بشرية في آخر ١٠ دقايق. والرد بيتكتب بـarea صريحة.

drop function if exists mawzafin.chat_ai_say(text, text);

CREATE OR REPLACE FUNCTION mawzafin.chat_ai_say(p_secret text, p_body text, p_message_id text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare v_id text; v_bot uuid; v_area text;
begin
  if not mawzafin.chat_ai_secret_ok(p_secret) then raise exception 'NO_SECRET'; end if;
  select id into v_bot from mawzafin.people where name = 'مساعد الموظفين' and token_hash is null limit 1;
  if v_bot is null then raise exception 'NO_BOT'; end if;

  if coalesce(p_message_id, '') <> '' then
    select m.area into v_area from mawzafin.chat_messages m where m.id = p_message_id;
  end if;
  if v_area is null then
    select m.area into v_area
      from mawzafin.chat_messages m
     where m.deleted_at is null
       and coalesce(m.is_support, false) = false
       and (m.person_id is null or m.person_id <> v_bot)
       and m.created_at > now() - interval '10 minutes'
     order by m.created_at desc
     limit 1;
  end if;

  insert into mawzafin.chat_messages (id, person_id, author, body, area)
  values ('msg-' || replace(gen_random_uuid()::text, '-', ''), v_bot, 'مساعد الموظفين', p_body, coalesce(v_area, 'mawzafin'))
  returning id into v_id;
  return jsonb_build_object('ok', true, 'id', v_id, 'area', coalesce(v_area, 'mawzafin'));
end $function$;

grant execute on function mawzafin.chat_ai_say(text, text, text) to anon, authenticated, service_role;
