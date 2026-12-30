-- v86: عدّاد مشاهدات الإعلان لكل إعلان على حدة
-- كل إعلان له ad_id (uuid). لما الإعلان يتغير في ad_set يتغير ad_id،
-- والمشاهدات القديمة تفضل محفوظة تحت ad_id القديم ومش بتتحسب على الإعلان الحالي.
-- أول تطبيق: الإعلانات الحالية تاخد ad_id جديد، وكل المشاهدات القديمة تتختم بـ
-- uuid صفري (legacy) عشان عدّادات الإعلانات الحالية (زي جبنة في الموظفين) تبدأ من صفر.

-- 1) جدول ad_slot: عمود ad_id
alter table mawzafin.ad_slot add column if not exists ad_id uuid;
update mawzafin.ad_slot set ad_id = gen_random_uuid() where ad_id is null;
alter table mawzafin.ad_slot alter column ad_id set default gen_random_uuid();
alter table mawzafin.ad_slot alter column ad_id set not null;
create unique index if not exists ad_slot_ad_id_uidx on mawzafin.ad_slot(ad_id);

-- 2) جدول ad_views: عمود ad_id (المشاهدات القديمة = uuid صفري) + مفتاح فريد (شخص، يوم، نوع، إعلان)
alter table mawzafin.ad_views add column if not exists ad_id uuid;
update mawzafin.ad_views set ad_id = '00000000-0000-0000-0000-000000000000'::uuid where ad_id is null;
alter table mawzafin.ad_views alter column ad_id set not null;
do $$
begin
  if exists (
    select 1 from pg_constraint
    where conname = 'ad_views_pkey'
      and conrelid = 'mawzafin.ad_views'::regclass
      and array_length(conkey, 1) = 3
  ) then
    alter table mawzafin.ad_views drop constraint ad_views_pkey;
  end if;
  if not exists (
    select 1 from pg_constraint
    where conname = 'ad_views_pkey'
      and conrelid = 'mawzafin.ad_views'::regclass
  ) then
    alter table mawzafin.ad_views add constraint ad_views_pkey primary key (person_id, day, kind, ad_id);
  end if;
end $$;
create index if not exists ad_views_area_ad_idx on mawzafin.ad_views(area, ad_id);

-- 3) ad_read: يرجع ad_id الإعلان مع الكلام والميديا
create or replace function mawzafin.ad_read(p_token text default null, p_area text default null)
returns jsonb
language plpgsql
stable security definer
set search_path to 'mawzafin'
as $function$
declare pid uuid; v_owner boolean; v_area text;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then return null; end if;
  v_owner := coalesce(mawzafin._is_owner(pid), false);
  if v_owner and nullif(btrim(coalesce(p_area, '')), '') is not null then
    v_area := btrim(p_area);
  else
    v_area := mawzafin._area_of(pid);
  end if;
  if not mawzafin._ad_area_ok(v_area) then return null; end if;
  return (
    select jsonb_build_object(
      'title', a.title, 'subtitle', a.subtitle,
      'media_kind', a.media_kind, 'media', a.media_url, 'area', a.area,
      'ad_id', a.ad_id
    )
    from mawzafin.ad_slot a
    where a.area = v_area
    limit 1
  );
end $function$;

-- 4) ad_set: لو الكلام أو الميديا اتغيروا فعلاً، ad_id يتغير (العدّاد يبدأ من صفر)؛
-- إعادة حفظ نفس الإعلان من غير تغيير ما بتغيّرش ad_id
create or replace function mawzafin.ad_set(p_token text, p_title text, p_subtitle text, p_media_kind text, p_media text, p_area text default null)
returns jsonb
language plpgsql
security definer
set search_path to 'mawzafin'
as $function$
declare pid uuid; v_owner boolean; v_kind text; v_area text;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  v_owner := coalesce(mawzafin._is_owner(pid), false);
  if v_owner is not true then raise exception 'NOT_OWNER'; end if;
  v_area := coalesce(nullif(btrim(coalesce(p_area, '')), ''), mawzafin._area_of(pid));
  if not mawzafin._ad_area_ok(v_area)
     or not exists (select 1 from mawzafin.areas a where a.id = v_area) then
    raise exception 'AREA_NOT_ALLOWED';
  end if;
  v_kind := case when p_media_kind in ('image','video') and nullif(btrim(p_media),'') is not null then p_media_kind else 'none' end;
  insert into mawzafin.ad_slot (area, title, subtitle, media_kind, media_url, updated_at)
  values (v_area, coalesce(nullif(btrim(p_title), ''), 'ضع إعلانك هنا'), coalesce(btrim(p_subtitle), ''), v_kind,
          case when v_kind = 'none' then null else btrim(p_media) end, now())
  on conflict (area) do update
    set title = excluded.title, subtitle = excluded.subtitle, media_kind = excluded.media_kind,
        media_url = excluded.media_url, updated_at = now(),
        ad_id = case
          when ad_slot.title is distinct from excluded.title
            or ad_slot.subtitle is distinct from excluded.subtitle
            or ad_slot.media_kind is distinct from excluded.media_kind
            or ad_slot.media_url is distinct from excluded.media_url
          then gen_random_uuid()
          else ad_slot.ad_id
        end;
  return mawzafin.ad_read(p_token, v_area);
end $function$;

-- 5) ad_view: المشاهدة تتختم بـ ad_id الإعلان الحالي لمنطقة صاحب الجلسة (واحد لكل شخص/يوم/نوع/إعلان)
create or replace function mawzafin.ad_view(p_token text, p_kind text)
returns jsonb
language plpgsql
security definer
set search_path to 'mawzafin'
as $function$
declare pid uuid; v_owner boolean; v_kind text; v_day date; v_area text; v_ad_id uuid;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  v_owner := coalesce(mawzafin._is_owner(pid), false);
  if v_owner is true then return jsonb_build_object('ok', true, 'counted', false); end if;
  v_area := mawzafin._area_of(pid);
  if not mawzafin._ad_area_ok(v_area) then return jsonb_build_object('ok', true, 'counted', false); end if;
  select a.ad_id into v_ad_id from mawzafin.ad_slot a where a.area = v_area limit 1;
  if v_ad_id is null then return jsonb_build_object('ok', true, 'counted', false); end if;
  v_kind := case when p_kind = 'offers' then 'offers' else 'home' end;
  v_day := (now() at time zone 'Africa/Cairo')::date;
  insert into mawzafin.ad_views (person_id, day, kind, area, ad_id)
  values (pid, v_day, v_kind, v_area, v_ad_id)
  on conflict (person_id, day, kind, ad_id) do nothing;
  return jsonb_build_object('ok', true, 'counted', true, 'ad_id', v_ad_id);
end $function$;

-- 6) ad_stats: الأرقام للإعلان الحالي بس (ad_id الحالي للمنطقة)
create or replace function mawzafin.ad_stats(p_token text, p_area text default null)
returns jsonb
language plpgsql
stable security definer
set search_path to 'mawzafin'
as $function$
declare pid uuid; v_owner boolean; v_day date; v_area text; v_ad_id uuid; out jsonb;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then return null; end if;
  v_owner := coalesce(mawzafin._is_owner(pid), false);
  if v_owner is not true then return null; end if;
  v_area := coalesce(nullif(btrim(coalesce(p_area, '')), ''), mawzafin._area_of(pid));
  if not mawzafin._ad_area_ok(v_area) then return null; end if;
  select a.ad_id into v_ad_id from mawzafin.ad_slot a where a.area = v_area limit 1;
  if v_ad_id is null then
    return jsonb_build_object(
      'people', 0, 'views', 0, 'today_people', 0, 'today_views', 0,
      'home_views', 0, 'offers_views', 0, 'ad_id', null
    );
  end if;
  v_day := (now() at time zone 'Africa/Cairo')::date;
  select jsonb_build_object(
    'people', count(distinct person_id),
    'views', coalesce(sum(views), 0),
    'today_people', count(distinct person_id) filter (where day = v_day),
    'today_views', coalesce(sum(views) filter (where day = v_day), 0),
    'home_views', coalesce(sum(views) filter (where kind = 'home'), 0),
    'offers_views', coalesce(sum(views) filter (where kind = 'offers'), 0),
    'ad_id', v_ad_id
  ) into out from mawzafin.ad_views where area = v_area and ad_id = v_ad_id;
  return out;
end $function$;

grant execute on function mawzafin.ad_read(text, text) to anon, authenticated;
grant execute on function mawzafin.ad_set(text, text, text, text, text, text) to anon, authenticated;
grant execute on function mawzafin.ad_stats(text, text) to anon, authenticated;
grant execute on function mawzafin.ad_view(text, text) to anon, authenticated;

notify pgrst, 'reload schema';
