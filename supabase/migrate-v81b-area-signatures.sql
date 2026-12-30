-- v81b: توحيد التوقيعات (مفيش overload) — app_state(p_token) زي الأول،
-- والداخل بقى app_state_impl(p_token, p_area)، وصاحب التطبيق عنده app_state_area(p_token, p_area).

drop function if exists mawzafin.app_state(text, text);
drop function if exists mawzafin.app_state_impl(text);

create or replace function mawzafin.app_state(p_token text)
returns jsonb
language sql
security definer
set search_path to 'mawzafin'
as $function$
  select case
    when (r -> 'stats' ->> 'registered') is null then r
    else jsonb_set(r, '{stats,registered}',
      to_jsonb(greatest(0, (r -> 'stats' ->> 'registered')::int
        - (select count(*)::int from mawzafin.people p where p.name = 'مساعد الموظفين' and p.token_hash is null))))
  end
  from mawzafin.app_state_impl(p_token, null::text) as r;
$function$
;

-- صاحب التطبيق: نفس الحالة لكن لمنطقة محددة
create or replace function mawzafin.app_state_area(p_token text, p_area text)
returns jsonb
language plpgsql
security definer
set search_path to 'mawzafin'
as $function$
declare pid uuid;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  if not coalesce((select o.is_owner from mawzafin.people o where o.id = pid), false) then raise exception 'NOT_OWNER'; end if;
  return mawzafin.app_state_impl(p_token, p_area);
end $function$
;

grant execute on function mawzafin.app_state(p_token text) to anon, authenticated, service_role;
grant execute on function mawzafin.app_state_impl(p_token text, p_area text) to anon, authenticated, service_role;
grant execute on function mawzafin.app_state_area(p_token text, p_area text) to anon, authenticated, service_role;
