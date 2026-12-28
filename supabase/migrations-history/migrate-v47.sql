-- v47: the phone's push token, so the server can reach a person with the app closed.
create table if not exists mawzafin.push_tokens (
  person_id uuid primary key references mawzafin.people(id) on delete cascade,
  fcm_token text not null,
  platform text not null default 'android',
  updated_at timestamptz not null default now()
);
alter table mawzafin.push_tokens enable row level security;
revoke all on mawzafin.push_tokens from anon, authenticated;

create or replace function mawzafin.push_register(p_token text, p_fcm text)
returns jsonb language plpgsql security definer set search_path = mawzafin as $$
declare pid uuid; v_fcm text;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  v_fcm := btrim(coalesce(p_fcm, ''));
  if length(v_fcm) < 20 then raise exception 'BAD_TOKEN'; end if;
  insert into mawzafin.push_tokens (person_id, fcm_token, updated_at)
    values (pid, v_fcm, now())
    on conflict (person_id) do update set fcm_token = excluded.fcm_token, updated_at = now();
  return jsonb_build_object('ok', true);
end $$;
grant execute on function mawzafin.push_register(text, text) to anon, authenticated;

-- who should hear about a new notification, and what the phone should show
create or replace function mawzafin.push_targets(p_kind text, p_ref text)
returns jsonb language plpgsql security definer set search_path = mawzafin as $$
declare out jsonb;
begin
  if p_kind = 'chat' then
    select coalesce(jsonb_agg(jsonb_build_object('person', p.id, 'token', t.fcm_token)), '[]'::jsonb)
      into out from mawzafin.people p join mawzafin.push_tokens t on t.person_id = p.id
     where p.last_seen > now() - interval '30 days';
    return out;
  end if;
  return '[]'::jsonb;
end $$;
revoke all on function mawzafin.push_targets(text, text) from anon, authenticated;

notify pgrst, 'reload schema';
select 'v47 done' as step;
