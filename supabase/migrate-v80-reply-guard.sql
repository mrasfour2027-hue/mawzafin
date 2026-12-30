-- v80: reply guard في مكتب المالك
-- (١) السيرفر يرفض أي رد على شخص ماكتبش الأول في نفس الخيط.
-- (٢) خيوط «الدعم» و«الخاص» اللي مفيهاش رسالة من الطرف التاني مش بتظهر في «كل المحادثات».
-- (٣) دالة رد خاصة بالمكتب على «الخاص» (owner_dm_reply) عشان الجارد يبقى على باب المكتب بس،
--     و«رسايلي» بتاعة صاحب التطبيق تفضل زي ما هي (يقدر يبدأ محادثة بنفسه).

-- ١) الدعم: لازم يكون فيه رسالة واردة من الشخص
CREATE OR REPLACE FUNCTION mawzafin.owner_support_reply(p_token text, p_person text, p_body text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare pid uuid; v_body text; v_person uuid;
begin
  pid := mawzafin._pid(p_token); if pid is null then raise exception 'NO_SESSION'; end if;
  if not mawzafin._is_owner(pid) then raise exception 'NOT_OWNER'; end if;
  v_person := p_person::uuid;
  -- الجارد: مفيش رد على حد ماكتبش الأول
  if not exists (select 1 from mawzafin.support_messages m where m.person_id = v_person and not m.from_owner) then
    raise exception 'NO_INCOMING';
  end if;
  v_body := left(btrim(coalesce(p_body, '')), 1000);
  if length(v_body) < 1 then raise exception 'EMPTY'; end if;
  insert into mawzafin.support_messages (person_id, from_owner, body, seen_by_person) values (v_person, true, v_body, false);
  update mawzafin.support_threads set last_at = now() where person_id = v_person;
  return jsonb_build_object('ok', true);
end $function$
;

-- ١ب) صورة في الدعم: نفس الجارد
CREATE OR REPLACE FUNCTION mawzafin.owner_support_photo(p_token text, p_person uuid, p_path text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin', 'public'
AS $function$
declare pid uuid; v_path text; v_id text;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  if not mawzafin._is_owner(pid) then raise exception 'NOT_OWNER'; end if;
  if not exists (select 1 from mawzafin.support_messages m where m.person_id = p_person and not m.from_owner) then
    raise exception 'NO_INCOMING';
  end if;
  v_path := btrim(coalesce(p_path, ''));
  if length(v_path) < 8 or v_path not like 'support/%' then raise exception 'BAD_PATH'; end if;
  v_id := 'sup-' || substr(md5(random()::text), 1, 10);
  insert into mawzafin.support_messages (id, person_id, from_owner, body, photo_key, seen_by_person)
  values (v_id, p_person::uuid, true, '', left(v_path, 200), false);
  update mawzafin.support_threads set last_at = now() where person_id = p_person::uuid;
  return jsonb_build_object('ok', true, 'id', v_id);
end $function$
;

-- ٢) رد المكتب على «الخاص»: صاحب التطبيق طرف في المحادثة، والطرف التاني كتب الأول
CREATE OR REPLACE FUNCTION mawzafin.owner_dm_reply(p_token text, p_dm text, p_body text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare pid uuid; d mawzafin.chat_dms; v_peer uuid; v_id text; v_body text;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  if not mawzafin._is_owner(pid) then raise exception 'NOT_OWNER'; end if;
  select * into d from mawzafin.chat_dms where id = p_dm;
  if d.id is null then raise exception 'NOT_FOUND'; end if;
  if pid is distinct from d.a and pid is distinct from d.b then raise exception 'NO_ACCESS'; end if;
  v_peer := case when d.a = pid then d.b else d.a end;
  if not exists (
    select 1 from mawzafin.chat_dm_messages m
    where m.dm_id = d.id and m.from_person = v_peer and m.deleted_at is null
  ) then
    raise exception 'NO_INCOMING';
  end if;
  v_body := btrim(coalesce(p_body, ''));
  if length(v_body) < 1 then raise exception 'EMPTY'; end if;
  if length(v_body) > 1000 then v_body := left(v_body, 1000); end if;
  v_id := 'dmm-' || replace(gen_random_uuid()::text, '-', '');
  insert into mawzafin.chat_dm_messages (id, dm_id, from_person, body) values (v_id, d.id, pid, v_body);
  update mawzafin.chat_dms set last_at = now() where id = d.id;
  return jsonb_build_object('ok', true, 'id', v_id);
end $function$
;

grant execute on function mawzafin.owner_dm_reply(p_token text, p_dm text, p_body text) to anon, authenticated, service_role;

-- ٣) القايمة: خيوط الدعم والخاص اللي مفيهاش رسالة من الطرف التاني مش بتظهر
CREATE OR REPLACE FUNCTION mawzafin.owner_threads(p_token text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare pid uuid; v_admin boolean; v_owner uuid;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  v_admin := coalesce((select o.is_owner from mawzafin.people o where o.id = pid), false);
  if not v_admin then raise exception 'NOT_OWNER'; end if;
  select o.id into v_owner from mawzafin.people o where o.is_owner limit 1;
  return coalesce((
    select jsonb_agg(jsonb_build_object('kind', kind, 'id', id, 'title', title, 'party', party, 'person', person, 'last', last, 'at', at, 'can_reply', can_reply) order by at desc)
    from (
      select distinct on (pair_key) kind, id, title, party, person, last, at, pair_key, can_reply
      from (
        select 'shop'::text as kind, t.id as id, 'العميل: ' || coalesce(nullif(btrim(pc.name), ''), 'مجهول') as title, s.name as party, t.customer_id as person, coalesce(m.body, '') as last, m.created_at as at, false as can_reply,
               case when s.created_by is null then 'shop:' || t.id else 'p:' || least(t.customer_id, s.created_by)::text || ':' || greatest(t.customer_id, s.created_by)::text end as pair_key
        from mawzafin.shop_threads t join mawzafin.shops s on s.id = t.shop_id left join mawzafin.people pc on pc.id = t.customer_id
        join lateral (select body, created_at from mawzafin.shop_messages where thread_id = t.id and deleted_at is null order by created_at desc limit 1) m on true
        union all
        select 'dm', d.id, 'دردشة خاصة', coalesce(nullif(btrim(case when d.a = v_owner then pb.name else pa.name end), ''), 'مجهول'), case when d.a = v_owner then d.b else d.a end, coalesce(m.body, ''), m.created_at,
               case when (d.a = v_owner or d.b = v_owner) and exists (select 1 from mawzafin.chat_dm_messages x where x.dm_id = d.id and x.deleted_at is null and x.from_person = case when d.a = v_owner then d.b else d.a end) then true else false end as can_reply,
               'p:' || least(d.a, d.b)::text || ':' || greatest(d.a, d.b)::text
        from mawzafin.chat_dms d left join mawzafin.people pa on pa.id = d.a left join mawzafin.people pb on pb.id = d.b
        join lateral (select body, created_at from mawzafin.chat_dm_messages where dm_id = d.id and deleted_at is null order by created_at desc limit 1) m on true
        -- الجارد: لو صاحب التطبيق طرف في الخاص، الخيط بيبان بس لو الطرف التاني كتب.
        -- خيوط بين ناس تانية (هو مش طرف) بتفضل زي ما هي — دي للمراقبة بس.
        where (d.a <> v_owner and d.b <> v_owner)
           or exists (select 1 from mawzafin.chat_dm_messages x where x.dm_id = d.id and x.deleted_at is null and x.from_person = case when d.a = v_owner then d.b else d.a end)
        union all
        select 'ride', r.id, 'الرحلة', 'مشوار ' || r.kind || ' من ' || r.from_place || ' لـ ' || r.to_place, null::uuid, coalesce(m.body, ''), m.created_at, false, 'ride:' || r.id
        from mawzafin.rides r join lateral (select body, created_at from mawzafin.ride_messages where ride_id = r.id and deleted_at is null order by created_at desc limit 1) m on true
        union all
        select 'reg', t.person_id::text, 'طلب', coalesce(nullif(btrim(p.name), ''), 'مجهول'), t.person_id, coalesce(m.body, ''), m.created_at, false, 'p:' || least(t.person_id, v_owner)::text || ':' || greatest(t.person_id, v_owner)::text
        from mawzafin.reg_threads t left join mawzafin.people p on p.id = t.person_id join lateral (select body, created_at from mawzafin.reg_messages where person_id = t.person_id order by created_at desc limit 1) m on true
        union all
        select 'support', t.person_id::text, 'الدعم', coalesce(nullif(btrim(p.name), ''), 'مجهول'), t.person_id, coalesce(m.body, ''), m.created_at, true as can_reply, 'p:' || least(t.person_id, v_owner)::text || ':' || greatest(t.person_id, v_owner)::text
        from mawzafin.support_threads t left join mawzafin.people p on p.id = t.person_id join lateral (select body, created_at from mawzafin.support_messages where person_id = t.person_id order by created_at desc limit 1) m on true
        -- الجارد: الدعم بيبان بس لو الشخص كتب
        where exists (select 1 from mawzafin.support_messages s2 where s2.person_id = t.person_id and not s2.from_owner)
        union all
        select 'ask', x.id, 'طلب: ' || left(coalesce(x.body, ''), 60), coalesce(nullif(btrim(case when x.person_id = v_owner then x.peer_name else x.who end), ''), 'مجهول'), case when x.person_id = v_owner then x.peer else x.person_id end, coalesce(m.body, 'الطلب: ' || left(coalesce(x.body, ''), 120)), coalesce(m.created_at, x.created_at), false, 'p:' || least(x.person_id, x.peer)::text || ':' || greatest(x.person_id, x.peer)::text
        from (
          select q.id, q.person_id, q.body, q.created_at, coalesce((select r.person_id from mawzafin.registrations r where r.id = q.registration_id), v_owner) as peer,
                 (select p.name from mawzafin.people p where p.id = q.person_id) as who,
                 (select p.name from mawzafin.people p where p.id = (select r.person_id from mawzafin.registrations r where r.id = q.registration_id)) as peer_name
          from mawzafin.driver_requests q
          union all
          select a.id, a.person_id, a.body, a.created_at, coalesce((select m2.person_id from mawzafin.market_ads m2 where m2.id = a.ad_id), v_owner),
                 (select p.name from mawzafin.people p where p.id = a.person_id),
                 (select p.name from mawzafin.people p where p.id = (select m2.person_id from mawzafin.market_ads m2 where m2.id = a.ad_id))
          from mawzafin.market_asks a
        ) x left join lateral (select body, created_at from mawzafin.ask_messages where request_id = x.id and deleted_at is null order by created_at desc limit 1) m on true
      ) cand order by pair_key, at desc
    ) dedup where pair_key <> 'p:' || v_owner::text || ':' || v_owner::text
  ), '[]'::jsonb);
end $function$
;
