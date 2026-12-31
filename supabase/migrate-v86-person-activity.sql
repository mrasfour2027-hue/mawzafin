-- كارت «النشاط» في صفحة الشخص: كل رقم بيتدس ويفتح اللي وراه.
-- دالة واحدة بترجّع قايمة العناصر لنوع واحد (محل/إعلان/طلب/تقييم/مشوار/تسجيل).
-- قراءة بس، ولصاحب التطبيق وحده، وبنفس شكل owner_person.

CREATE OR REPLACE FUNCTION mawzafin.owner_person_items(p_token text, p_person uuid, p_kind text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin', 'extensions'
AS $function$
declare pid uuid; v_owner boolean;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  select coalesce(p.is_owner, false) into v_owner from mawzafin.people p where p.id = pid;
  if not coalesce(v_owner, false) then raise exception 'NOT_OWNER'; end if;
  if not exists (select 1 from mawzafin.people where id = p_person) then raise exception 'NOT_FOUND'; end if;

  if p_kind = 'shops' then
    return coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', s.id, 'title', s.name,
        'sub', concat_ws(' · ', nullif(coalesce(s.address, ''), ''), nullif(coalesce(s.phone, ''), '')),
        'at', s.updated_at, 'shop', s.id) order by s.updated_at desc)
      from mawzafin.shops s
      where s.created_by = p_person or s.owner_person = p_person), '[]'::jsonb);
  elsif p_kind = 'ads' then
    return coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', a.id, 'title', a.title,
        'sub', concat_ws(' · ', nullif(coalesce(a.price, ''), ''), nullif(coalesce(a.category, ''), ''), nullif(coalesce(a.area, ''), '')),
        'at', a.created_at) order by a.created_at desc)
      from mawzafin.market_ads a
      where a.person_id = p_person), '[]'::jsonb);
  elsif p_kind = 'asks' then
    return coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', k.id, 'title', left(coalesce(k.body, ''), 90),
        'sub', coalesce(ad.title, ''), 'at', k.created_at) order by k.created_at desc)
      from mawzafin.market_asks k
      left join mawzafin.market_ads ad on ad.id = k.ad_id
      where k.person_id = p_person), '[]'::jsonb);
  elsif p_kind = 'reviews' then
    return coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', v.id, 'title', left(coalesce(v.body, ''), 90),
        'sub', concat_ws(' · ', coalesce(s.name, ''), repeat('★', greatest(1, least(5, coalesce(v.stars, 5))))),
        'at', v.created_at, 'shop', v.shop_id) order by v.created_at desc)
      from mawzafin.reviews v
      left join mawzafin.shops s on s.id = v.shop_id
      where v.person_id = p_person), '[]'::jsonb);
  elsif p_kind = 'rides' then
    return coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', r.id, 'title', concat_ws(' ← ', nullif(coalesce(r.from_place, ''), ''), nullif(coalesce(r.to_place, ''), '')),
        'sub', coalesce(r.status, ''), 'at', r.created_at) order by r.created_at desc)
      from mawzafin.rides r
      where r.created_by = p_person or r.driver_id = p_person), '[]'::jsonb);
  elsif p_kind = 'regs' then
    return coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', g.id, 'title', g.name, 'sub', coalesce(g.kind, ''), 'at', g.created_at) order by g.created_at desc)
      from mawzafin.registrations g
      where g.person_id = p_person), '[]'::jsonb);
  end if;

  raise exception 'BAD_KIND';
end $function$
;

grant execute on function mawzafin.owner_person_items(p_token text, p_person uuid, p_kind text) to anon, authenticated, service_role;
