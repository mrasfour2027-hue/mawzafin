-- v84: «الدعم» يظهر في «رسايلي» (inbox_list) — آخر رسالة + الوقت + عدّاد غير المقروء
-- الدعم مش مربوط بمنطقة: بيرجع لكل حساب في أي منطقة عن طريق person_id بس.
-- والرسالة اللي من المالك ولسه مش مقروءة (seen_by_person = false) هي اللي بتعدّ في «الجديد».

CREATE OR REPLACE FUNCTION mawzafin.inbox_list(p_token text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare pid uuid; v_seen timestamptz; v_room jsonb; v_support jsonb; v_area text;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  select last_at into v_seen from mawzafin.chat_reads where person_id = pid; v_area := mawzafin._area_of(pid);
  select jsonb_build_object(
    'kind', 'public', 'id', null, 'peer', null,
    'last', (select left(c.body, 60) from mawzafin.chat_messages c where c.deleted_at is null and c.area = v_area order by c.created_at desc limit 1),
    'last_at', (select c.created_at from mawzafin.chat_messages c where c.deleted_at is null and c.area = v_area order by c.created_at desc limit 1),
    'unread', (select count(*) from mawzafin.chat_messages c
               where c.deleted_at is null and c.area = v_area and c.person_id is distinct from pid
                 and c.created_at > coalesce(v_seen, now() - interval '30 days'))
  ) into v_room;
  -- خيط الدعم: بيظهر دايمًا في «رسايلي» عشان مايختفيش بعد ما الشخص يفتحه
  select jsonb_build_object(
    'kind', 'support', 'id', null, 'peer', 'الدعم',
    'last', (select left(coalesce(nullif(btrim(coalesce(m.body, '')), ''), 'صورة'), 60)
               from mawzafin.support_messages m where m.person_id = pid order by m.created_at desc limit 1),
    'last_at', (select max(m.created_at) from mawzafin.support_messages m where m.person_id = pid),
    'unread', (select count(*) from mawzafin.support_messages m
               where m.person_id = pid and m.from_owner and not coalesce(m.seen_by_person, false))
  ) into v_support;
  return jsonb_build_object(
    'room', v_room,
    'support', v_support,
    'dms', mawzafin.dm_list(p_token),
    'shops', coalesce((
      select jsonb_agg(jsonb_build_object(
        'kind', 'shop',
        'id', t.id,
        'peer', s.name,
        'last', (select left(m.body, 60) from mawzafin.shop_messages m
                 where m.thread_id = t.id and m.deleted_at is null order by m.created_at desc limit 1),
        'last_at', (select max(m.created_at) from mawzafin.shop_messages m where m.thread_id = t.id and m.deleted_at is null),
        'unread', (select count(*) from mawzafin.shop_messages m
                   where m.thread_id = t.id and m.from_owner = false and m.seen_by_owner = false and m.deleted_at is null)
      ) order by (select max(m.created_at) from mawzafin.shop_messages m where m.thread_id = t.id and m.deleted_at is null) desc)
      from mawzafin.shop_threads t
      join mawzafin.shops s on s.id = t.shop_id
      where (s.created_by = pid or s.owner_person = pid)
        and exists (select 1 from mawzafin.shop_messages m where m.thread_id = t.id and m.deleted_at is null)
    ), '[]'::jsonb)
  );
end
$function$;

grant execute on function mawzafin.inbox_list(text) to anon, authenticated, service_role;
