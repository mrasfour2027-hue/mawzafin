-- v90: صاحب التطبيق يقدر يرد على أي حد كتب له حاجة — شكوى أو اقتراح كمان، مش خيط «الدعم» بس.
-- السبب: الجارد القديم (NO_INCOMING) كان بيقفل الرد على أي حد ماكتبش في «الدعم» بالتحديد،
-- فحتى لو الشخص بعت شكوى أو اقتراح من «البلاغات»، صاحب التطبيق ماكانش يقدر يبدأ معاه كلام.
-- الاختيار التاني (مش مطبق): نشيل الجارد خالص لصاحب التطبيق.

create or replace function mawzafin.owner_support_reply(p_token text, p_person text, p_body text)
returns jsonb
language plpgsql
security definer
set search_path to 'mawzafin'
as $function$
declare pid uuid; v_body text; v_person uuid;
begin
  pid := mawzafin._pid(p_token); if pid is null then raise exception 'NO_SESSION'; end if;
  if not mawzafin._is_owner(pid) then raise exception 'NOT_OWNER'; end if;
  v_person := p_person::uuid;
  -- الجارد: مفيش رد على حد ماكتبش الأول — «كتب» يعني رسالة دعم أو شكوى أو اقتراح
  if not exists (select 1 from mawzafin.support_messages m where m.person_id = v_person and not m.from_owner)
     and not exists (select 1 from mawzafin.complaints c where c.person_id = v_person)
     and not exists (select 1 from mawzafin.suggestions s where s.person_id = v_person)
  then raise exception 'NO_INCOMING'; end if;
  v_body := left(btrim(coalesce(p_body, '')), 1000);
  if length(v_body) < 1 then raise exception 'EMPTY'; end if;
  insert into mawzafin.support_messages (person_id, from_owner, body, seen_by_person) values (v_person, true, v_body, false);
  update mawzafin.support_threads set last_at = now() where person_id = v_person;
  return jsonb_build_object('ok', true);
end $function$;
