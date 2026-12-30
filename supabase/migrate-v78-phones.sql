-- v78: أرقام السواقين والصنايعية ظاهرة لكل الناس
-- reg_public بيرجّع phone لصفوف السواق بس، وcraft_public بيرجّعه للصنايعية.
-- باقي الأقسام (مدرسين، سمسار، مستعمل) أرقامها تفضل مخفية.

create or replace function mawzafin.reg_public()
returns jsonb
language plpgsql
security definer
as $$
begin
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', r.id,
      'kind', r.kind,
      'name', r.name,
      'available', r.available,
      'data', coalesce((
        select jsonb_object_agg(s.k, s.v)
        from (
          select kv.key as k,
            case
              when jsonb_typeof(kv.value) = 'string' then
                case
                  when btrim(kv.value #>> '{}') = '' then kv.value
                  else to_jsonb(nullif(btrim(regexp_replace(kv.value #>> '{}', '(0?1[0125][0-9]{8}|201[0125][0-9]{8})', '', 'g')), ''))
                end
              else kv.value
            end as v
          from jsonb_each(r.data) kv
          where lower(kv.key) not in ('phone','mobile','phone2','mobile2','whatsapp','whatsapp2','tel','telephone','contact','رقم','موبايل','تليفون','واتساب')
        ) s
        where s.v is not null
      ), '{}'::jsonb),
      'created_at', r.created_at,
      'asks', (select count(*) from mawzafin.driver_requests d where d.registration_id = r.id),
      'rating_avg', coalesce((select round(avg(x.stars)::numeric, 1) from mawzafin.reg_ratings x where x.reg_id = r.id), 0),
      'rating_count', (select count(*) from mawzafin.reg_ratings x where x.reg_id = r.id),
      'contacts', (select count(*) from mawzafin.tap_events e where e.target_id = r.id and e.action in ('contact','call')),
      'phone', case when r.kind = 'driver' then nullif(btrim(coalesce(r.phone, '')), '') else null end
    ) order by (select count(*) from mawzafin.driver_requests d where d.registration_id = r.id) desc, r.created_at desc)
    from mawzafin.registrations r
  ), '[]'::jsonb);
end
$$;

create or replace function mawzafin.craft_public(p_trade text default null::text)
returns jsonb
language plpgsql
security definer
as $$
declare
  v_trade text;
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
      'contacts', (select count(*) from mawzafin.tap_events e where e.target_id = r.id and e.action in ('contact','call')),
      'phone', nullif(btrim(coalesce(r.phone, '')), '')
    ) order by r.available desc, r.created_at desc)
    from mawzafin.registrations r
    where r.kind = 'craft' and (v_trade is null or coalesce(r.data->>'trade', '') = v_trade)
  ), '[]'::jsonb);
end
$$;
