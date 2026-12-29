-- v74: تعليقات على كل عناصر «خدمات الجيران»
-- جدول nb_comments + دوال nb_comment / nb_comments / nb_comment_del
-- + nb_list بقى بيرجّع comments_count لكل عنصر (عن طريق _nb_counts فوق _nb_list_v73)

create table if not exists mawzafin.nb_comments (
  id text primary key,
  kind text not null,
  item_id text not null,
  person_id uuid not null,
  body text not null check (btrim(body) <> ''),
  created_at timestamp with time zone not null default now()
);
alter table mawzafin.nb_comments enable row level security;

create index if not exists nb_comments_kind_item_idx on mawzafin.nb_comments (kind, item_id);

-- نسيب نسخة nb_list القديمة باسم _nb_list_v73 ونلفّها بواحدة بتزود عدد التعليقات
do $$
begin
  if exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
              where n.nspname = 'mawzafin' and p.proname = 'nb_list')
     and not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
                      where n.nspname = 'mawzafin' and p.proname = '_nb_list_v73') then
    alter function mawzafin.nb_list(text) rename to _nb_list_v73;
  end if;
end $$;

create or replace function mawzafin._nb_counts(p_arr jsonb, p_kind text)
returns jsonb
language sql
stable
security definer
set search_path to 'mawzafin', 'extensions'
as $function$
  select coalesce(
    jsonb_agg(e || jsonb_build_object('comments_count', coalesce(c.n, 0)) order by ord),
    '[]'::jsonb)
  from jsonb_array_elements(coalesce(p_arr, '[]'::jsonb)) with ordinality as t(e, ord)
  left join (
    select item_id, count(*)::int as n
      from mawzafin.nb_comments
     where kind = p_kind
     group by item_id
  ) c on c.item_id = e->>'id';
$function$;

create or replace function mawzafin.nb_list(p_token text)
returns jsonb
language sql
stable
security definer
set search_path to 'mawzafin', 'extensions'
as $function$
  with b as (select mawzafin._nb_list_v73(p_token) as j)
  select jsonb_build_object(
    'alerts', mawzafin._nb_counts(j->'alerts', 'alert'),
    'groups', mawzafin._nb_counts(j->'groups', 'group'),
    'trips', mawzafin._nb_counts(j->'trips', 'trip'),
    'offers', mawzafin._nb_counts(j->'offers', 'offer'),
    'queue', mawzafin._nb_counts(j->'queue', 'queue'),
    'jobs', mawzafin._nb_counts(j->'jobs', 'job'),
    'lost', mawzafin._nb_counts(j->'lost', 'lost'),
    'events', mawzafin._nb_counts(j->'events', 'event'),
    'care', mawzafin._nb_counts(j->'care', 'care')
  )
  from b;
$function$;

-- إضافة تعليق: الاسم من people، الجسم مطلوب ومحدود ٤٠٠ حرف، والعنصر لازم يكون موجود
create or replace function mawzafin.nb_comment(p_token text, p_kind text, p_item_id text, p_body text)
returns jsonb
language plpgsql
security definer
set search_path to 'mawzafin', 'extensions'
as $function$
declare
  pid uuid;
  v_kind text;
  v_item text;
  v_body text;
  v_id text;
  v_ok boolean := false;
  v_cnt integer;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  v_kind := btrim(coalesce(p_kind, ''));
  v_item := left(btrim(coalesce(p_item_id, '')), 64);
  v_body := mawzafin._nb_txt(p_body, 400, '');
  if v_item = '' then raise exception 'NOT_FOUND'; end if;
  if v_body = '' then raise exception 'NEED_BODY'; end if;

  if v_kind = 'alert' then
    select exists(select 1 from mawzafin.nb_alerts where id = v_item) into v_ok;
  elsif v_kind = 'group' then
    select exists(select 1 from mawzafin.nb_groups where id = v_item) into v_ok;
  elsif v_kind = 'trip' then
    select exists(select 1 from mawzafin.nb_trips where id = v_item) into v_ok;
  elsif v_kind = 'offer' then
    select exists(select 1 from mawzafin.nb_offers where id = v_item) into v_ok;
  elsif v_kind = 'queue' then
    select exists(select 1 from mawzafin.nb_queue where id = v_item) into v_ok;
  elsif v_kind = 'job' then
    select exists(select 1 from mawzafin.nb_jobs where id = v_item) into v_ok;
  elsif v_kind = 'lost' then
    select exists(select 1 from mawzafin.nb_lost where id = v_item) into v_ok;
  elsif v_kind = 'event' then
    select exists(select 1 from mawzafin.nb_events where id = v_item) into v_ok;
  elsif v_kind = 'care' then
    select exists(select 1 from mawzafin.nb_care where id = v_item) into v_ok;
  else
    raise exception 'BAD_KIND';
  end if;
  if not v_ok then raise exception 'NOT_FOUND'; end if;

  select count(*) into v_cnt from mawzafin.nb_comments
   where person_id = pid and created_at > now() - interval '1 minute';
  if v_cnt >= 20 then raise exception 'TOO_FAST'; end if;

  v_id := 'nbc-' || replace(gen_random_uuid()::text, '-', '');
  insert into mawzafin.nb_comments (id, kind, item_id, person_id, body)
  values (v_id, v_kind, v_item, pid, v_body);
  return jsonb_build_object('ok', true, 'id', v_id);
end $function$;

-- تعليقات عنصر واحد: الأقدم الأول، ومع كل تعليق اسم صاحبه وهل أقدر أمسحه (صاحبه أو الأدمن)
create or replace function mawzafin.nb_comments(p_token text, p_kind text, p_item_id text)
returns jsonb
language plpgsql
stable
security definer
set search_path to 'mawzafin', 'extensions'
as $function$
declare
  pid uuid;
  v_owner boolean;
  v_kind text;
  v_item text;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  v_owner := coalesce(mawzafin._is_owner(pid), false);
  v_kind := btrim(coalesce(p_kind, ''));
  v_item := btrim(coalesce(p_item_id, ''));

  return jsonb_build_object('comments', coalesce((
    select jsonb_agg(x order by x_at asc) from (
      select c.created_at as x_at, jsonb_build_object(
        'id', c.id,
        'author', coalesce(nullif(p.name, ''), 'جار'),
        'body', c.body,
        'created_at', c.created_at,
        'mine', c.person_id = pid,
        'can_delete', (c.person_id = pid or v_owner)
      ) as x
      from mawzafin.nb_comments c left join mawzafin.people p on p.id = c.person_id
      where c.kind = v_kind and c.item_id = v_item
      order by c.created_at asc limit 100) q), '[]'::jsonb));
end $function$;

-- مسح تعليق: صاحبه أو أدمن التطبيق
create or replace function mawzafin.nb_comment_del(p_token text, p_id text)
returns jsonb
language plpgsql
security definer
set search_path to 'mawzafin', 'extensions'
as $function$
declare
  pid uuid;
  v_owner boolean;
  v_hit integer := 0;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  v_owner := coalesce(mawzafin._is_owner(pid), false);
  delete from mawzafin.nb_comments
   where id = btrim(coalesce(p_id, '')) and (person_id = pid or v_owner);
  get diagnostics v_hit = row_count;
  return jsonb_build_object('ok', v_hit > 0);
end $function$;

revoke execute on function mawzafin._nb_list_v73(text) from anon, authenticated;
grant execute on function mawzafin._nb_counts(jsonb, text) to anon, authenticated, service_role;
grant execute on function mawzafin.nb_list(text) to anon, authenticated, service_role;
grant execute on function mawzafin.nb_comment(text, text, text, text) to anon, authenticated, service_role;
grant execute on function mawzafin.nb_comments(text, text, text) to anon, authenticated, service_role;
grant execute on function mawzafin.nb_comment_del(text, text) to anon, authenticated, service_role;
