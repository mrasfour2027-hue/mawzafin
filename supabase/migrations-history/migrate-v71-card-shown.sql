-- v71: سطر «الكارت ظهر» — صاحب محل عنده رسالة مش مقروءة، والكارت ظهر على شاشته.
-- بيتكتب في نفس صف الشخص اللي فيه last_build، من غير أي جدول جديد.
-- السطر ده لينا إحنا (بنعرف منه هل الكارت اتشاف ولا لأ)، مش بيتبعت لحد.

alter table mawzafin.people add column if not exists card_shown_at timestamp with time zone;
alter table mawzafin.people add column if not exists card_shown_count integer not null default 0;
alter table mawzafin.people add column if not exists card_shown_unread integer;

create or replace function mawzafin.app_card_shown(p_token text, p_count integer)
returns jsonb
language plpgsql
security definer
set search_path to 'mawzafin'
as $function$
declare pid uuid;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  update mawzafin.people
     set card_shown_at = now(),
         card_shown_count = coalesce(card_shown_count, 0) + 1,
         card_shown_unread = greatest(coalesce(p_count, 0), 0)
   where id = pid;
  return jsonb_build_object('ok', true);
end $function$;
grant execute on function mawzafin.app_card_shown(text, integer) to anon, authenticated;
