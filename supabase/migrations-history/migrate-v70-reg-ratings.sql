-- v70: تقييم الأشخاص جوه التابات الأربعة (صنايعية / مدرسين / سمسار / سواقين)
--        + عدّاد «تواصل / اتصال» لكل شخص، من نفس جدول الضغطات الموجود.
--
-- القاعدة: أرقام حقيقية بس. الشخص اللي لسه محدش قيّمه بيظهر «لسه مفيش تقييم»،
-- مش صفر نجوم. والعدّاد بيعدّ ضغطات «تواصل» و«اتصل» الحقيقية على الشخص ده.

create table if not exists mawzafin.reg_ratings (
  id text primary key,
  reg_id text not null,
  person_id uuid not null,
  stars integer not null check (stars between 1 and 5),
  created_at timestamp with time zone not null default now(),
  unique (reg_id, person_id)
);
alter table mawzafin.reg_ratings enable row level security;
revoke all on mawzafin.reg_ratings from anon, authenticated;
create index if not exists reg_ratings_reg_idx on mawzafin.reg_ratings (reg_id);
create index if not exists reg_ratings_person_idx on mawzafin.reg_ratings (person_id);

-- تقييم واحد لكل شخص لكل إعلان. الشخص مايقدرش يقيّم نفسه، والنجوم من ١ لـ٥.
create or replace function mawzafin.reg_rate(p_token text, p_reg_id text, p_stars integer)
returns jsonb
language plpgsql
security definer
set search_path to 'mawzafin'
as $function$
declare
  pid uuid;
  v_reg mawzafin.registrations;
  v_recent int;
  v_avg numeric;
  v_count int;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  if p_stars is null or p_stars < 1 or p_stars > 5 then raise exception 'BAD_REQUEST'; end if;
  select * into v_reg from mawzafin.registrations r where r.id = p_reg_id;
  if v_reg.id is null then raise exception 'NOT_FOUND'; end if;
  if v_reg.person_id = pid then raise exception 'SELF'; end if;
  select count(*) into v_recent from mawzafin.reg_ratings x
   where x.person_id = pid and x.created_at > now() - interval '1 hour';
  if v_recent >= 30 then raise exception 'TOO_MANY'; end if;

  insert into mawzafin.reg_ratings (id, reg_id, person_id, stars)
  values ('rr_' || replace(gen_random_uuid()::text, '-', ''), p_reg_id, pid, p_stars)
  on conflict (reg_id, person_id) do update set stars = excluded.stars, created_at = now();

  select round(avg(x.stars)::numeric, 1), count(*) into v_avg, v_count
    from mawzafin.reg_ratings x where x.reg_id = p_reg_id;
  return jsonb_build_object('ok', true, 'average', v_avg, 'count', v_count, 'mine', p_stars);
end $function$;
grant execute on function mawzafin.reg_rate(text, text, integer) to anon, authenticated;

-- العرض العام: نفس الحقول القديمة + التقييم + عدّاد التواصل.
create or replace function mawzafin.reg_public()
returns jsonb
language plpgsql
stable
security definer
set search_path to 'mawzafin'
as $function$
begin
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', r.id,
      'kind', r.kind,
      'name', r.name,
      'available', r.available,
      'data', coalesce((
        select jsonb_object_agg(s.k, s.v) from (
          select kv.key as k,
                 case when jsonb_typeof(kv.value) = 'string'
                      then case when btrim(kv.value #>> '{}') = '' then kv.value
                                else to_jsonb(nullif(btrim(regexp_replace(kv.value #>> '{}', '(0?1[0125][0-9]{8}|201[0125][0-9]{8})', '', 'g')), '')) end
                      else kv.value end as v
          from jsonb_each(r.data) kv
          where lower(kv.key) not in ('phone','mobile','phone2','mobile2','whatsapp','whatsapp2','tel','telephone','contact','رقم','موبايل','تليفون','واتساب')
        ) s where s.v is not null
      ), '{}'::jsonb),
      'created_at', r.created_at,
      'asks', (select count(*) from mawzafin.driver_requests d where d.registration_id = r.id),
      'rating_avg', coalesce((select round(avg(x.stars)::numeric, 1) from mawzafin.reg_ratings x where x.reg_id = r.id), 0),
      'rating_count', (select count(*) from mawzafin.reg_ratings x where x.reg_id = r.id),
      'contacts', (select count(*) from mawzafin.tap_events e where e.target_id = r.id and e.action in ('contact','call'))
    ) order by (select count(*) from mawzafin.driver_requests d where d.registration_id = r.id) desc, r.created_at desc)
    from mawzafin.registrations r), '[]'::jsonb);
end $function$;

create or replace function mawzafin.craft_public(p_trade text default null::text)
returns jsonb
language plpgsql
stable
security definer
set search_path to 'mawzafin'
as $function$
declare v_trade text;
begin
  v_trade := nullif(btrim(coalesce(p_trade, '')), '');
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', r.id,
      'name', r.name,
      'available', r.available,
      'trade', coalesce(r.data->>'trade', ''),
      'area', coalesce(r.data->>'area', ''),
      'hours', coalesce(r.data->>'hours', ''),
      'note', coalesce(r.data->>'note', ''),
      'created_at', r.created_at,
      'rating_avg', coalesce((select round(avg(x.stars)::numeric, 1) from mawzafin.reg_ratings x where x.reg_id = r.id), 0),
      'rating_count', (select count(*) from mawzafin.reg_ratings x where x.reg_id = r.id),
      'contacts', (select count(*) from mawzafin.tap_events e where e.target_id = r.id and e.action in ('contact','call'))
    ) order by r.available desc, r.created_at desc)
    from mawzafin.registrations r
    where r.kind = 'craft' and (v_trade is null or coalesce(r.data->>'trade', '') = v_trade)
  ), '[]'::jsonb);
end $function$;
