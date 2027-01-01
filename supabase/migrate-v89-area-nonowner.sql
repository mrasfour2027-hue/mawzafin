-- v89: app_state_area لازم تشتغل لأي حد، مش لصاحب التطبيق بس.
-- العميل بقى بينادي app_state_area على طول (بمنطقته)، والدالة القديمة كانت بترفض
-- أي حساب مش owner بـNOT_OWNER، فالتحميل كله كان بيفشل والتطبيق يفتح فاضي
-- (مفيش محلات ولا عروض ولا دردشة) لكل المستخدمين غير صاحب التطبيق.
-- الحل: لو اللي بينادي مش owner، p_area بتتطنش وبيشوف منطقته هو.
-- صاحب التطبيق زي ما هو: p_area اللي بيبعتها هي اللي بتتحكم.

CREATE OR REPLACE FUNCTION mawzafin.app_state_area(p_token text, p_area text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'mawzafin' AS $function$
declare pid uuid; r jsonb; v text; own text; isown boolean;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  select o.area, coalesce(o.is_owner, false) into own, isown from mawzafin.people o where o.id = pid;
  v := nullif(btrim(coalesce(p_area, '')), '');
  -- غير صاحب التطبيق: p_area بتتطنش وبيشوف منطقته هو
  if not coalesce(isown, false) then
    v := nullif(btrim(coalesce(own, '')), '');
  end if;
  r := mawzafin.app_state_impl(p_token, v);
  if v is null then return r; end if;
  return jsonb_set(r, '{stats}', jsonb_build_object(
    'registered', (select count(*) from mawzafin.people p where p.area = v),
    'active_now', (select count(*) from mawzafin.people p where p.area = v and p.last_seen > now() - interval '15 minutes')
  ), true);
end $function$;
