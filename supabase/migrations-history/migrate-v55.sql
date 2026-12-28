-- v55: a plain log of every push attempt, so a missing notification can be traced
-- instead of guessed. Nothing here is read by the app; only the owner's SQL sees it.

create table if not exists mawzafin.push_log (
  id bigserial primary key,
  person_id uuid,
  kind text not null,
  detail text,
  at timestamptz not null default now()
);
alter table mawzafin.push_log enable row level security;
revoke all on mawzafin.push_log from anon, authenticated;

-- The app says what it saw: no bridge, no token, permission refused, registered.
create or replace function mawzafin.push_note(p_token text, p_note text)
returns jsonb language plpgsql security definer set search_path = mawzafin as $$
declare pid uuid; v text;
begin
  pid := mawzafin._pid(p_token);
  v := coalesce(p_note, '');
  insert into mawzafin.push_log (person_id, kind, detail)
    values (pid, split_part(v, '|', 1), left(v, 300));
  return jsonb_build_object('ok', true);
exception when others then
  return jsonb_build_object('ok', false);
end $$;
grant execute on function mawzafin.push_note(text, text) to anon, authenticated;

-- Same contract as before, plus one log row for every attempt, good or bad.
create or replace function mawzafin.push_register(p_token text, p_fcm text)
returns jsonb language plpgsql security definer set search_path = mawzafin as $$
declare pid uuid; v_fcm text;
begin
  pid := mawzafin._pid(p_token);
  v_fcm := btrim(coalesce(p_fcm, ''));
  if pid is null then
    insert into mawzafin.push_log (person_id, kind, detail) values (null, 'register_no_session', left(v_fcm, 24));
    raise exception 'NO_SESSION';
  end if;
  if length(v_fcm) < 20 then
    insert into mawzafin.push_log (person_id, kind, detail) values (pid, 'register_bad_token', left(v_fcm, 24));
    raise exception 'BAD_TOKEN';
  end if;
  insert into mawzafin.push_tokens (person_id, fcm_token, updated_at)
    values (pid, v_fcm, now())
    on conflict (person_id) do update set fcm_token = excluded.fcm_token, updated_at = now();
  insert into mawzafin.push_log (person_id, kind, detail) values (pid, 'register_ok', left(v_fcm, 24));
  return jsonb_build_object('ok', true);
end $$;
grant execute on function mawzafin.push_register(text, text) to anon, authenticated;

notify pgrst, 'reload schema';
select 'v55 ready' as step;
