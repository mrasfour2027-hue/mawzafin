-- v91: صاحب الإعلان في «السمسار» يقدر يعدّل إعلانه بنفسه أو يشيله لما يتباع.
--
-- نفس قاعدة المحلات: كل واحد بيعدّل صفّه هو بس (person_id = صاحب التوكن)،
-- وصاحب التطبيق زي ما هو شايف كل حاجة من reg_list. مفيش أي وصول لصفوف حد تاني.

CREATE OR REPLACE FUNCTION mawzafin.reg_edit_ad(
  p_token text, p_id text, p_name text, p_phone text, p_data jsonb, p_available boolean DEFAULT true
) RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare pid uuid; v_name text; v_phone text;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  v_name := left(btrim(coalesce(p_name, '')), 80);
  v_phone := left(btrim(coalesce(p_phone, '')), 30);
  if length(v_name) < 2 then raise exception 'BAD_NAME'; end if;
  if length(regexp_replace(v_phone, '[^0-9]', '', 'g')) < 8 then raise exception 'BAD_PHONE'; end if;
  update mawzafin.registrations
     set name = v_name,
         phone = v_phone,
         data = coalesce(p_data, data),
         available = coalesce(p_available, available)
   where id = p_id and person_id = pid and kind in ('sell', 'buy');
  if not found then raise exception 'NOT_FOUND'; end if;
  return jsonb_build_object('ok', true);
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.reg_remove_ad(p_token text, p_id text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare pid uuid;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  delete from mawzafin.registrations
   where id = p_id and person_id = pid and kind in ('sell', 'buy');
  if not found then raise exception 'NOT_FOUND'; end if;
  return jsonb_build_object('ok', true);
end $function$
;

grant execute on function mawzafin.reg_edit_ad(text, text, text, text, jsonb, boolean) to anon, authenticated, service_role;
grant execute on function mawzafin.reg_remove_ad(text, text) to anon, authenticated, service_role;
