-- v45: 2 new sign-ins an hour per address was turning real neighbours away on a
-- shared carrier address. Six still stops a crawler that creates rows in a loop.
create or replace function mawzafin.sign_in(p_token text, p_name text, p_create boolean default true, p_client text default null)
returns jsonb
language plpgsql security definer set search_path = mawzafin, extensions as $$
declare v uuid; v_hash text; v_name text; v_old text; v_ip text; v_recent int; v_client boolean;
        v_final text; v_try int; v_taken boolean;
begin
  if p_token is null or length(p_token) < 32 then raise exception 'BAD_TOKEN'; end if;
  v_client := coalesce(p_client, '') = 'app-1';
  v_hash := encode(digest(p_token, 'sha256'), 'hex');
  if exists (select 1 from mawzafin.revoked_tokens r where r.token_hash = v_hash) then
    begin
      perform mawzafin.log_sign_in(p_name, v_hash, 'revoked');
    exception when others then null;
    end;
    raise exception 'REVOKED';
  end if;
  v_name := nullif(btrim(coalesce(p_name, '')), '');
  if v_name is not null then
    if length(v_name) < 2 or length(v_name) > 40 then raise exception 'BAD_NAME'; end if;
    if v_name !~ '[[:alpha:]]' then raise exception 'BAD_NAME'; end if;
    if lower(v_name) in ('input text', 'text', 'اكتب اسمك', 'اسمك', 'undefined', 'null', 'guest') then
      raise exception 'BAD_NAME';
    end if;
  end if;

  select id, name into v, v_old from mawzafin.people where token_hash = v_hash;
  if v is not null then
    if v_name is not null and v_name is distinct from v_old then
      begin
        update mawzafin.people set name = v_name, last_seen = now() where id = v;
        begin
          perform mawzafin.log_sign_in(v_name, v_hash, 'renamed');
        exception when others then null;
        end;
        return jsonb_build_object('ok', true, 'adopted', false, 'name', v_name, 'renamed', true, 'name_taken', false);
      exception when unique_violation then
        -- another device already uses that name: keep the name this device has
        return jsonb_build_object('ok', true, 'adopted', false, 'name', v_old, 'renamed', false, 'name_taken', true);
      end;
    end if;
    update mawzafin.people set last_seen = now() where id = v;
    return jsonb_build_object('ok', true, 'adopted', false, 'name', v_old, 'renamed', false, 'name_taken', false);
  end if;

  if not v_client then
    begin
      perform mawzafin.log_sign_in(v_name, v_hash, 'not_the_app');
    exception when others then null;
    end;
    raise exception 'APP_ONLY';
  end if;
  if not coalesce(p_create, true) then
    begin
      perform mawzafin.log_sign_in(v_name, v_hash, 'unknown_device');
    exception when others then null;
    end;
    return jsonb_build_object('ok', false, 'reason', 'UNKNOWN_DEVICE');
  end if;
  v_ip := mawzafin.request_ip();
  if v_ip is not null then
    select count(*) into v_recent from mawzafin.sign_in_log
      where ip = v_ip and outcome in ('new', 'adopted') and at > now() - interval '1 hour';
    if v_recent >= 6 then
      begin
        perform mawzafin.log_sign_in(v_name, v_hash, 'rate_limited');
      exception when others then null;
      end;
      raise exception 'TOO_MANY';
    end if;
  end if;

  -- a name nobody has signed in with yet is adopted, whatever its letters' case
  if v_name is not null then
    select id into v from mawzafin.people
     where token_hash is null and lower(name) = lower(v_name)
     order by created_at limit 1;
  end if;
  if v is not null then
    update mawzafin.people set token_hash = v_hash, name = coalesce(v_name, name), last_seen = now() where id = v;
    begin
      perform mawzafin.log_sign_in(v_name, v_hash, 'adopted');
    exception when others then null;
    end;
    return jsonb_build_object('ok', true, 'adopted', true, 'name', coalesce(v_name, v_old), 'renamed', false, 'name_taken', false);
  end if;

  -- the name belongs to another device: keep the person, add a number they can see
  v_final := coalesce(v_name, 'جار');
  v_taken := false;
  if v_name is not null and exists (select 1 from mawzafin.people p where lower(p.name) = lower(v_name)) then
    v_taken := true;
    for v_try in 2..99 loop
      v_final := v_name || ' ' || v_try;
      exit when not exists (select 1 from mawzafin.people p where lower(p.name) = lower(v_final));
    end loop;
    if exists (select 1 from mawzafin.people p where lower(p.name) = lower(v_final)) then
      v_final := v_name || ' ' || substr(md5(random()::text), 1, 4);
    end if;
  end if;

  insert into mawzafin.people (name, token_hash, last_seen) values (v_final, v_hash, now());
  begin
    perform mawzafin.log_sign_in(v_final, v_hash, 'new');
  exception when others then null;
  end;
  return jsonb_build_object('ok', true, 'adopted', false, 'name', v_final, 'renamed', v_taken, 'name_taken', false);
end $$;
grant execute on function mawzafin.sign_in(text, text, boolean, text) to anon, authenticated;
select 'v45 done' as step;
