-- v81: فحص سريع للرقم قبل شاشة الدخول
-- بيرجّع هل فيه حساب قديم بالرقم ده (نفس شرط sign_in_phone: phone + token_hash)
-- وأول اسم بس، عشان شاشة الدخول ترحّب بالراجل وتخفي اختيار المنطقة.

create or replace function mawzafin.phone_check(p_phone text)
returns jsonb
language plpgsql
security definer
set search_path to 'mawzafin'
as $$
declare
  v_phone text;
  v_name text;
  v_first text;
begin
  v_phone := mawzafin.phone_norm(p_phone);
  if v_phone is null then
    return jsonb_build_object('exists', false, 'name', '');
  end if;
  select p.name into v_name
    from mawzafin.people p
   where p.phone = v_phone and p.token_hash is not null
   order by p.last_seen desc nulls last
   limit 1;
  if v_name is null then
    return jsonb_build_object('exists', false, 'name', '');
  end if;
  select w into v_first
    from regexp_split_to_table(btrim(v_name), '\s+') as w
   where w ~ '[[:alpha:]]'
   limit 1;
  return jsonb_build_object(
    'exists', true,
    'name', left(coalesce(v_first, btrim(v_name)), 40)
  );
end
$$;

revoke all on function mawzafin.phone_check(text) from public;
grant execute on function mawzafin.phone_check(text) to anon, authenticated, service_role;
