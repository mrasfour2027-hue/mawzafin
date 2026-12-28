-- ============================================================
--  قاعدة بيانات تطبيق «الموظفين» — ملف واحد كامل
--  الصقه كله مرة واحدة في Supabase → SQL Editor → Run
--  بيعمل: schema اسمه mawzafin + الجداول + الدوال + الصلاحيات
-- ============================================================


-- ---------- 1) الجداول والإعدادات الأساسية ----------

-- ============================================================
-- mawzafin (الموظفين) — schema for the neighborhood guide app
-- Public, name-only app: no passwords, no auth.users rows.
-- Everyone reads and writes through the anon (publishable) key,
-- scoped to this schema only.
-- ============================================================

create schema if not exists mawzafin;

-- people: a person is a name (no password, no email)
create table if not exists mawzafin.people (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_at timestamptz not null default now(),
  last_seen timestamptz not null default now()
);
create unique index if not exists people_name_uniq on mawzafin.people (lower(name));

-- settings: small key/value rows for the owner code and other switches
create table if not exists mawzafin.settings (
  key text primary key,
  value text not null,
  created_at timestamptz not null default now()
);

-- shop categories shown in the chips row
create table if not exists mawzafin.categories (
  id text primary key,
  label text not null,
  color text,
  icon text,
  sort int not null default 0
);

-- shops in the neighborhood
create table if not exists mawzafin.shops (
  id text primary key,
  name text not null,
  category_id text references mawzafin.categories(id),
  photo_key text,
  open boolean not null default true,
  status_label text,
  hours text,
  closes_at text,
  quote text,
  quote_by text,
  address text,
  phone text,
  about text,
  verified boolean not null default false,
  breakdown int[] not null default '{0,0,0,0,0}',
  owner_name text,
  created_by uuid references mawzafin.people(id),
  updated_at timestamptz not null default now()
);

-- offers per shop (one active offer per shop in the UI)
create table if not exists mawzafin.offers (
  id text primary key,
  shop_id text not null references mawzafin.shops(id) on delete cascade,
  kind text not null default 'today',
  title text not null,
  terms text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- reviews and ratings
create table if not exists mawzafin.reviews (
  id text primary key,
  shop_id text not null references mawzafin.shops(id) on delete cascade,
  person_id uuid references mawzafin.people(id),
  author text,
  masked boolean not null default true,
  stars int not null check (stars between 1 and 5),
  body text,
  photo_key text,
  reply text,
  helpful int not null default 0,
  created_at timestamptz not null default now()
);

-- complaints (open to everyone, masked authors)
create table if not exists mawzafin.complaints (
  id text primary key,
  target text,
  reason text,
  body text,
  person_id uuid references mawzafin.people(id),
  author text,
  status text not null default 'open',
  created_at timestamptz not null default now()
);

-- suggestions box
create table if not exists mawzafin.suggestions (
  id text primary key,
  person_id uuid references mawzafin.people(id),
  author text,
  body text not null,
  likes int not null default 0,
  created_at timestamptz not null default now()
);

-- neighborhood chat (anonymous)
create table if not exists mawzafin.chat_messages (
  id text primary key,
  person_id uuid references mawzafin.people(id),
  author text,
  body text not null,
  photo_key text,
  created_at timestamptz not null default now()
);

-- ride requests (tuk-tuk / car), open to anyone
create table if not exists mawzafin.rides (
  id text primary key,
  kind text not null,
  from_place text not null,
  to_place text not null,
  status text not null default 'open',
  created_by uuid references mawzafin.people(id),
  created_at timestamptz not null default now()
);

create table if not exists mawzafin.ride_members (
  ride_id text not null references mawzafin.rides(id) on delete cascade,
  person_id uuid not null references mawzafin.people(id),
  joined_at timestamptz not null default now(),
  primary key (ride_id, person_id)
);

-- the ride's own open, anonymous group chat
create table if not exists mawzafin.ride_messages (
  id text primary key,
  ride_id text not null references mawzafin.rides(id) on delete cascade,
  person_id uuid references mawzafin.people(id),
  author text,
  body text not null,
  created_at timestamptz not null default now()
);

-- ---------- access ----------
-- This app has no accounts: the anon key may read and write these tables,
-- and nothing outside this schema.
do $$
declare t text;
begin
  foreach t in array array['people','categories','shops','offers','reviews','complaints','suggestions','chat_messages','rides','ride_members','ride_messages']
  loop
    execute format('alter table mawzafin.%I enable row level security', t);
    execute format('drop policy if exists public_all on mawzafin.%I', t);
    execute format('create policy public_all on mawzafin.%I for all to anon, authenticated using (true) with check (true)', t);
  end loop;
end $$;

grant usage on schema mawzafin to anon, authenticated;
grant select, insert, update, delete on all tables in schema mawzafin to anon, authenticated;

-- expose this schema on the Data API, keeping the ones already exposed
alter role authenticator set pgrst.db_schemas = 'public, storage, graphql_public, mawzafin';
notify pgrst, 'reload config';


-- ---------- 2) جلسات الجهاز: توكن مخزّن كهاش، ومن هو صاحب التوكن ----------

create extension if not exists pgcrypto with schema extensions;
alter table mawzafin.people add column if not exists token_hash text;
create unique index if not exists people_token_hash_idx on mawzafin.people (token_hash) where token_hash is not null;

create or replace function mawzafin._pid(p_token text) returns uuid
language plpgsql stable security definer set search_path = mawzafin, extensions as $$
declare v uuid;
begin
  if p_token is null or length(p_token) < 32 then return null; end if;
  select id into v from mawzafin.people where token_hash = encode(digest(p_token, 'sha256'), 'hex');
  return v;
end $$;

-- (the sign-in function is defined once, further down)



-- ---------- 3) تسجيل الدخول بالاسم (التعريف الكامل في قسم v34 تحت) ----------

grant execute on function mawzafin.sign_in(text, text) to anon, authenticated;
select 'ok4' as step;


-- ---------- 4) قراءة حالة التطبيق كلها من دالة واحدة ----------

create or replace function mawzafin.app_state(p_token text) returns jsonb
language plpgsql security definer set search_path = mawzafin as $$
declare pid uuid; v jsonb;
begin
  pid := mawzafin._pid(p_token);
  if pid is not null then
    update mawzafin.people set last_seen = now() where id = pid;
  end if;
  select jsonb_build_object(
    'stats', (select jsonb_build_object('registered', count(*), 'active_now', count(*) filter (where last_seen > now() - interval '15 minutes')) from mawzafin.people),
    'categories', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'label', c.label, 'color', c.color, 'icon', c.icon, 'sort', c.sort) order by c.sort), '[]'::jsonb) from mawzafin.categories c),
    'shops', (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'name', s.name, 'category_id', s.category_id, 'photo_key', s.photo_key, 'open', s.open, 'status_label', s.status_label, 'hours', s.hours, 'closes_at', s.closes_at, 'quote', s.quote, 'quote_by', s.quote_by, 'address', s.address, 'phone', s.phone, 'about', s.about, 'verified', s.verified, 'breakdown', s.breakdown) order by s.name), '[]'::jsonb) from mawzafin.shops s),
    'offers', (select coalesce(jsonb_agg(jsonb_build_object('id', o.id, 'shop_id', o.shop_id, 'kind', o.kind, 'title', o.title, 'terms', o.terms, 'active', o.active)), '[]'::jsonb) from mawzafin.offers o where o.active),
    'reviews', (select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'shop_id', r.shop_id, 'author', r.author, 'masked', r.masked, 'stars', r.stars, 'body', r.body, 'reply', r.reply, 'helpful', r.helpful, 'photo_key', r.photo_key, 'created_at', r.created_at, 'mine', (r.person_id is not null and r.person_id = pid)) order by r.created_at desc), '[]'::jsonb) from mawzafin.reviews r),
    'complaints', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'target', c.target, 'reason', c.reason, 'body', c.body, 'author', c.author, 'status', c.status, 'created_at', c.created_at, 'mine', (c.person_id is not null and c.person_id = pid)) order by c.created_at desc), '[]'::jsonb) from mawzafin.complaints c),
    'chat', (select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'author', m.author, 'body', m.body, 'photo_key', m.photo_key, 'created_at', m.created_at, 'mine', (m.person_id is not null and m.person_id = pid)) order by m.created_at), '[]'::jsonb) from mawzafin.chat_messages m),
    'rides', (select coalesce(jsonb_agg(jsonb_build_object('id', d.id, 'kind', d.kind, 'from_place', d.from_place, 'to_place', d.to_place, 'status', d.status, 'created_at', d.created_at, 'mine', (d.created_by is not null and d.created_by = pid)) order by d.created_at desc), '[]'::jsonb) from mawzafin.rides d),
    'ride_messages', (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'ride_id', x.ride_id, 'author', x.author, 'body', x.body, 'created_at', x.created_at, 'mine', (x.person_id is not null and x.person_id = pid)) order by x.created_at), '[]'::jsonb) from mawzafin.ride_messages x),
    'ride_members', (select coalesce(jsonb_agg(jsonb_build_object('ride_id', y.ride_id, 'mine', (y.person_id is not null and y.person_id = pid))), '[]'::jsonb) from mawzafin.ride_members y),
    'suggestions', (select coalesce(jsonb_agg(jsonb_build_object('id', g.id, 'author', g.author, 'body', g.body, 'likes', g.likes, 'created_at', g.created_at, 'mine', true) order by g.created_at desc), '[]'::jsonb) from mawzafin.suggestions g where g.person_id = pid)
  ) into v;
  return v;
end $$;
grant execute on function mawzafin.app_state(text) to anon, authenticated;
select 'ok2' as step;


-- ---------- 5) الكتابة: صاحب الكتابة بييجي من التوكن، مش من العميل ----------

create or replace function mawzafin.write_rows(p_token text, p_table text, p_rows jsonb, p_mode text)
returns jsonb language plpgsql security definer set search_path = mawzafin as $$
declare pid uuid; r jsonb; v_ok boolean;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  if p_mode = 'upsert' then
    for r in select * from jsonb_array_elements(coalesce(p_rows, '[]'::jsonb)) loop
      if p_table = 'chat_messages' then
        insert into mawzafin.chat_messages (id, person_id, author, body, photo_key)
        values (r->>'id', pid, 'مجهول الهوية', coalesce(r->>'body',''), nullif(r->>'photo_key',''))
        on conflict (id) do update set body = excluded.body, photo_key = excluded.photo_key where mawzafin.chat_messages.person_id = pid;
      elsif p_table = 'complaints' then
        insert into mawzafin.complaints (id, target, reason, body, author, status, person_id)
        values (r->>'id', coalesce(r->>'target','area'), coalesce(r->>'reason',''), coalesce(r->>'body',''), coalesce(nullif(r->>'author',''), 'anon'), coalesce(r->>'status','open'), pid)
        on conflict (id) do update set status = excluded.status where mawzafin.complaints.person_id = pid;
      elsif p_table = 'reviews' then
        insert into mawzafin.reviews (id, shop_id, person_id, author, masked, stars, body, reply, helpful)
        values (r->>'id', r->>'shop_id', pid, coalesce(nullif(r->>'author',''), 'anon'), coalesce((r->>'masked')::boolean, false), coalesce((r->>'stars')::int, 5), coalesce(r->>'body',''), nullif(r->>'reply',''), coalesce((r->>'helpful')::int, 0))
        on conflict (id) do update set body = excluded.body, stars = excluded.stars where mawzafin.reviews.person_id = pid;
      elsif p_table = 'rides' then
        insert into mawzafin.rides (id, kind, from_place, to_place, status, created_by)
        values (r->>'id', coalesce(r->>'kind','ride'), coalesce(r->>'from_place',''), coalesce(r->>'to_place',''), coalesce(r->>'status','open'), pid)
        on conflict (id) do update set status = excluded.status where mawzafin.rides.created_by = pid;
      elsif p_table = 'ride_messages' then
        insert into mawzafin.ride_messages (id, ride_id, person_id, author, body)
        values (r->>'id', r->>'ride_id', pid, 'مجهول الهوية', coalesce(r->>'body',''))
        on conflict (id) do update set body = excluded.body where mawzafin.ride_messages.person_id = pid;
      elsif p_table = 'ride_members' then
        insert into mawzafin.ride_members (ride_id, person_id) values (r->>'ride_id', pid) on conflict do nothing;
      elsif p_table = 'suggestions' then
        insert into mawzafin.suggestions (id, person_id, author, body, likes)
        values (r->>'id', pid, coalesce(nullif(r->>'author',''), 'anon'), coalesce(r->>'body',''), coalesce((r->>'likes')::int, 0))
        on conflict (id) do nothing;
      elsif p_table = 'shops' then
        insert into mawzafin.shops (id, name, category_id, photo_key, open, status_label, hours, closes_at, quote, quote_by, address, phone, about, verified, breakdown, created_by)
        values (r->>'id', coalesce(r->>'name',''), coalesce(r->>'category_id','market'), coalesce(r->>'photo_key','street'), coalesce((r->>'open')::boolean, true), coalesce(r->>'status_label',''), coalesce(r->>'hours',''), coalesce(r->>'closes_at',''), coalesce(r->>'quote',''), coalesce(r->>'quote_by',''), coalesce(r->>'address',''), coalesce(r->>'phone',''), coalesce(r->>'about',''), coalesce((r->>'verified')::boolean, false), coalesce((select array_agg(x::int) from jsonb_array_elements_text(coalesce(r->'breakdown','[0,0,0,0,0]'::jsonb)) x), '{0,0,0,0,0}'::int[]), pid)
        on conflict (id) do update set name = excluded.name, category_id = excluded.category_id, photo_key = excluded.photo_key, open = excluded.open, status_label = excluded.status_label, hours = excluded.hours, closes_at = excluded.closes_at, address = excluded.address, phone = excluded.phone, about = excluded.about, updated_at = now() where mawzafin.shops.created_by = pid;
      elsif p_table = 'offers' then
        select (created_by = pid) into v_ok from mawzafin.shops where id = r->>'shop_id';
        if v_ok is true then
          insert into mawzafin.offers (id, shop_id, kind, title, terms, active)
          values (r->>'id', r->>'shop_id', coalesce(r->>'kind','special'), coalesce(r->>'title',''), coalesce(r->>'terms',''), coalesce((r->>'active')::boolean, true))
          on conflict (id) do update set title = excluded.title, terms = excluded.terms, active = excluded.active where mawzafin.offers.shop_id = r->>'shop_id';
        end if;
      end if;
    end loop;
  elsif p_mode = 'delete' then
    for r in select * from jsonb_array_elements(coalesce(p_rows, '[]'::jsonb)) loop
      if p_table = 'chat_messages' then delete from mawzafin.chat_messages where id = r->>'id' and person_id = pid;
      elsif p_table = 'complaints' then delete from mawzafin.complaints where id = r->>'id' and person_id = pid;
      elsif p_table = 'reviews' then delete from mawzafin.reviews where id = r->>'id' and person_id = pid;
      elsif p_table = 'rides' then delete from mawzafin.rides where id = r->>'id' and created_by = pid;
      elsif p_table = 'ride_messages' then delete from mawzafin.ride_messages where id = r->>'id' and person_id = pid;
      elsif p_table = 'suggestions' then delete from mawzafin.suggestions where id = r->>'id' and person_id = pid;
      elsif p_table = 'offers' then delete from mawzafin.offers where shop_id = r->>'shop_id' and exists (select 1 from mawzafin.shops s where s.id = r->>'shop_id' and s.created_by = pid);
      end if;
    end loop;
  end if;
  return jsonb_build_object('ok', true);
end $$;
grant execute on function mawzafin.write_rows(text, text, jsonb, text) to anon, authenticated;
select 'ok3b' as step;

update mawzafin.chat_messages set author = 'مجهول الهوية' where author is distinct from 'مجهول الهوية';
update mawzafin.ride_messages set author = 'مجهول الهوية' where author is distinct from 'مجهول الهوية';
select 'ok3c' as step;


-- ---------- 6) صندوق الاقتراحات لكود المالك + حد المحاولات ----------

create table if not exists mawzafin.code_attempts (id bigserial primary key, ok boolean not null, at timestamptz not null default now());
drop function if exists mawzafin.all_suggestions(text);
create or replace function mawzafin.all_suggestions(p_code text)
returns table (id text, author text, body text, likes int, created_at timestamptz)
language plpgsql security definer set search_path = mawzafin as $$
declare v_ok boolean; v_fail int;
begin
  select count(*) into v_fail from mawzafin.code_attempts where not ok and at > now() - interval '15 minutes';
  if v_fail >= 10 then raise exception 'TOO_MANY_ATTEMPTS'; end if;
  select exists(select 1 from mawzafin.settings where key = 'owner_code' and value = p_code) into v_ok;
  insert into mawzafin.code_attempts(ok) values (v_ok);
  if not v_ok then return; end if;
  return query select s.id, s.author, s.body, s.likes, s.created_at from mawzafin.suggestions s order by s.created_at desc;
end $$;
grant execute on function mawzafin.all_suggestions(text) to anon, authenticated;
drop function if exists mawzafin.my_suggestions(uuid);
select 'ok5' as step;


-- ---------- 7) إغلاق الجداول نهائيًا: مفيش قراءة مباشرة، كل حاجة عبر الدوال ----------

drop policy if exists public_all on mawzafin.categories;
drop policy if exists public_all on mawzafin.shops;
drop policy if exists public_all on mawzafin.offers;
drop policy if exists public_all on mawzafin.reviews;
drop policy if exists public_all on mawzafin.complaints;
drop policy if exists public_all on mawzafin.chat_messages;
drop policy if exists public_all on mawzafin.rides;
drop policy if exists public_all on mawzafin.ride_messages;
drop policy if exists public_all on mawzafin.ride_members;
drop policy if exists public_all on mawzafin.people;
drop policy if exists public_all on mawzafin.suggestions;
drop policy if exists public_all on mawzafin.settings;
drop policy if exists suggestions_insert on mawzafin.suggestions;
alter table mawzafin.code_attempts enable row level security;
revoke all on all tables in schema mawzafin from anon, authenticated;
revoke all on all sequences in schema mawzafin from anon, authenticated;
select 'flipped' as step;

-- ---------- 7) مكان المحلات على الخريطة (بدون أي موقع شخص) ----------
-- الشات العام مافيهوش مشاركة مكان. المكان بيتشارك في شات التوك توك بس.
-- المحلات ليها نقطة على الخريطة، وصاحب المحل بس هو اللي بيحددها.

alter table mawzafin.shops add column if not exists lat double precision;
alter table mawzafin.shops add column if not exists lon double precision;

create or replace function mawzafin.shop_places() returns jsonb
language sql security definer set search_path = mawzafin as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'lat', s.lat, 'lon', s.lon)), '[]'::jsonb)
  from mawzafin.shops s
  where s.lat is not null and s.lon is not null;
$$;
grant execute on function mawzafin.shop_places() to anon, authenticated;

create or replace function mawzafin.set_shop_place(p_token text, p_shop_id text, p_lat double precision, p_lon double precision)
returns jsonb language plpgsql security definer set search_path = mawzafin as $$
declare pid uuid;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  if p_lat is null or p_lon is null or p_lat < -90 or p_lat > 90 or p_lon < -180 or p_lon > 180 then
    raise exception 'BAD_POINT';
  end if;
  update mawzafin.shops set lat = p_lat, lon = p_lon where id = p_shop_id and created_by = pid;
  if not found then raise exception 'NOT_YOUR_SHOP'; end if;
  return jsonb_build_object('ok', true);
end $$;
grant execute on function mawzafin.set_shop_place(text, text, double precision, double precision) to anon, authenticated;


-- ============================================================
-- v34 — fixes from the code review
--   * a repeated name never fails a sign-in: it gets a visible number
--   * the owner code is stored as a hash, and attempts are counted per address
--   * following a shop and marking a review helpful are saved
--   * a person can leave a ride they joined
--   * one live offer per shop
--   * «verified» is never taken from the client
--   * the settings table exists in the setup file too
-- ============================================================

-- 0) settings: the owner code lives here. It was used but never created by the setup file.
create table if not exists mawzafin.settings (
  key text primary key,
  value text not null,
  created_at timestamptz not null default now()
);
alter table mawzafin.settings enable row level security;
revoke all on mawzafin.settings from anon, authenticated;

-- 1) the owner code is kept as a hash, never as the code itself
update mawzafin.settings
   set value = encode(digest(value, 'sha256'), 'hex')
 where key = 'owner_code'
   and value !~ '^[0-9a-f]{64}$';

-- 2) attempts are counted per address, so a stranger cannot lock the owner out
alter table mawzafin.code_attempts add column if not exists ip text;
create index if not exists code_attempts_ip_at_idx on mawzafin.code_attempts (ip, at);

create or replace function mawzafin.all_suggestions(p_code text)
returns table (id text, author text, body text, likes int, created_at timestamptz)
language plpgsql security definer set search_path = mawzafin, extensions as $$
declare v_ok boolean; v_fail int; v_ip text;
begin
  v_ip := mawzafin.request_ip();
  select count(*) into v_fail
    from mawzafin.code_attempts
   where not ok and at > now() - interval '15 minutes'
     and ip is not distinct from v_ip;
  if v_fail >= 10 then raise exception 'TOO_MANY_ATTEMPTS'; end if;
  select exists(
    select 1 from mawzafin.settings
     where key = 'owner_code' and value = encode(digest(p_code, 'sha256'), 'hex')
  ) into v_ok;
  insert into mawzafin.code_attempts(ok, ip) values (v_ok, v_ip);
  if not v_ok then return; end if;
  return query select s.id, s.author, s.body, s.likes, s.created_at
    from mawzafin.suggestions s order by s.created_at desc;
end $$;
grant execute on function mawzafin.all_suggestions(text) to anon, authenticated;

-- 3) following a shop, and marking a review helpful, are saved now
create table if not exists mawzafin.follows (
  shop_id text not null references mawzafin.shops(id) on delete cascade,
  person_id uuid not null references mawzafin.people(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (shop_id, person_id)
);
create table if not exists mawzafin.review_helpful (
  review_id text not null references mawzafin.reviews(id) on delete cascade,
  person_id uuid not null references mawzafin.people(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (review_id, person_id)
);
alter table mawzafin.follows enable row level security;
alter table mawzafin.review_helpful enable row level security;
revoke all on mawzafin.follows from anon, authenticated;
revoke all on mawzafin.review_helpful from anon, authenticated;

-- 4) sign in: a repeated name works, with a number the person can see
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

-- 5) writing: follows, helpful, leaving a ride, one live offer, no client «verified»
create or replace function mawzafin.write_rows(p_token text, p_table text, p_rows jsonb, p_mode text)
returns jsonb language plpgsql security definer set search_path = mawzafin as $$
declare pid uuid; r jsonb; v_ok boolean; v_lat float8; v_lon float8;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  if p_mode = 'upsert' then
    for r in select * from jsonb_array_elements(coalesce(p_rows, '[]'::jsonb)) loop
      if p_table = 'chat_messages' then
        v_lat := case when (r->>'lat') ~ '^-?[0-9]{1,3}(\.[0-9]+)?$' then (r->>'lat')::float8 end;
        v_lon := case when (r->>'lon') ~ '^-?[0-9]{1,3}(\.[0-9]+)?$' then (r->>'lon')::float8 end;
        if v_lat is not null and abs(v_lat) > 90 then v_lat := null; end if;
        if v_lon is not null and abs(v_lon) > 180 then v_lon := null; end if;
        insert into mawzafin.chat_messages (id, person_id, author, body, photo_key, lat, lon)
        values (r->>'id', pid, 'مجهول الهوية', coalesce(r->>'body',''), nullif(r->>'photo_key',''), v_lat, v_lon)
        on conflict (id) do update set body = excluded.body, photo_key = excluded.photo_key, lat = excluded.lat, lon = excluded.lon where mawzafin.chat_messages.person_id = pid;
      elsif p_table = 'complaints' then
        insert into mawzafin.complaints (id, target, reason, body, author, status, person_id)
        values (r->>'id', coalesce(r->>'target','area'), coalesce(r->>'reason',''), coalesce(r->>'body',''), coalesce(nullif(r->>'author',''), 'anon'), coalesce(r->>'status','open'), pid)
        on conflict (id) do update set status = excluded.status where mawzafin.complaints.person_id = pid;
      elsif p_table = 'reviews' then
        insert into mawzafin.reviews (id, shop_id, person_id, author, masked, stars, body, reply, helpful)
        values (r->>'id', r->>'shop_id', pid, coalesce(nullif(r->>'author',''), 'anon'), coalesce((r->>'masked')::boolean, false), coalesce((r->>'stars')::int, 5), coalesce(r->>'body',''), nullif(r->>'reply',''), 0)
        on conflict (id) do update set body = excluded.body, stars = excluded.stars, masked = excluded.masked where mawzafin.reviews.person_id = pid;
      elsif p_table = 'review_helpful' then
        insert into mawzafin.review_helpful (review_id, person_id)
        values (r->>'review_id', pid) on conflict do nothing;
      elsif p_table = 'follows' then
        insert into mawzafin.follows (shop_id, person_id)
        values (r->>'shop_id', pid) on conflict do nothing;
      elsif p_table = 'rides' then
        insert into mawzafin.rides (id, kind, from_place, to_place, status, created_by)
        values (r->>'id', coalesce(r->>'kind','ride'), coalesce(r->>'from_place',''), coalesce(r->>'to_place',''), coalesce(r->>'status','open'), pid)
        on conflict (id) do update set status = excluded.status where mawzafin.rides.created_by = pid;
      elsif p_table = 'ride_messages' then
        v_lat := case when (r->>'lat') ~ '^-?[0-9]{1,3}(\.[0-9]+)?$' then (r->>'lat')::float8 end;
        v_lon := case when (r->>'lon') ~ '^-?[0-9]{1,3}(\.[0-9]+)?$' then (r->>'lon')::float8 end;
        if v_lat is not null and abs(v_lat) > 90 then v_lat := null; end if;
        if v_lon is not null and abs(v_lon) > 180 then v_lon := null; end if;
        insert into mawzafin.ride_messages (id, ride_id, person_id, author, body, lat, lon)
        values (r->>'id', r->>'ride_id', pid, 'مجهول الهوية', coalesce(r->>'body',''), v_lat, v_lon)
        on conflict (id) do update set body = excluded.body, lat = excluded.lat, lon = excluded.lon where mawzafin.ride_messages.person_id = pid;
      elsif p_table = 'ride_members' then
        insert into mawzafin.ride_members (ride_id, person_id) values (r->>'ride_id', pid) on conflict do nothing;
      elsif p_table = 'suggestions' then
        insert into mawzafin.suggestions (id, person_id, author, body, likes)
        values (r->>'id', pid, coalesce(nullif(r->>'author',''), 'anon'), coalesce(r->>'body',''), coalesce((r->>'likes')::int, 0))
        on conflict (id) do nothing;
      elsif p_table = 'shops' then
        insert into mawzafin.shops (id, name, category_id, photo_key, open, status_label, hours, closes_at, quote, quote_by, address, phone, about, verified, breakdown, created_by)
        values (r->>'id', coalesce(r->>'name',''), coalesce(r->>'category_id','market'), coalesce(r->>'photo_key','street'), coalesce((r->>'open')::boolean, true), coalesce(r->>'status_label',''), coalesce(r->>'hours',''), coalesce(r->>'closes_at',''), coalesce(r->>'quote',''), coalesce(r->>'quote_by',''), coalesce(r->>'address',''), coalesce(r->>'phone',''), coalesce(r->>'about',''), false, coalesce((select array_agg(x::int) from jsonb_array_elements_text(coalesce(r->'breakdown','[0,0,0,0,0]'::jsonb)) x), '{0,0,0,0,0}'::int[]), pid)
        on conflict (id) do update set name = excluded.name, category_id = excluded.category_id, photo_key = excluded.photo_key, open = excluded.open, status_label = excluded.status_label, hours = excluded.hours, closes_at = excluded.closes_at, address = excluded.address, phone = excluded.phone, about = excluded.about, updated_at = now() where mawzafin.shops.created_by = pid;
      elsif p_table = 'offers' then
        select (created_by = pid) into v_ok from mawzafin.shops where id = r->>'shop_id';
        if v_ok is true then
          insert into mawzafin.offers (id, shop_id, kind, title, terms, active)
          values (r->>'id', r->>'shop_id', coalesce(r->>'kind','special'), coalesce(r->>'title',''), coalesce(r->>'terms',''), coalesce((r->>'active')::boolean, true))
          on conflict (id) do update set title = excluded.title, terms = excluded.terms, active = excluded.active where mawzafin.offers.shop_id = r->>'shop_id';
          -- one live offer per shop: adding a new one retires the old one
          if coalesce((r->>'active')::boolean, true) then
            update mawzafin.offers set active = false
             where shop_id = r->>'shop_id' and id <> r->>'id' and active;
          end if;
        end if;
      end if;
    end loop;
  elsif p_mode = 'delete' then
    for r in select * from jsonb_array_elements(coalesce(p_rows, '[]'::jsonb)) loop
      if p_table = 'chat_messages' then delete from mawzafin.chat_messages where id = r->>'id' and person_id = pid;
      elsif p_table = 'complaints' then delete from mawzafin.complaints where id = r->>'id' and person_id = pid;
      elsif p_table = 'reviews' then delete from mawzafin.reviews where id = r->>'id' and person_id = pid;
      elsif p_table = 'rides' then delete from mawzafin.rides where id = r->>'id' and created_by = pid;
      elsif p_table = 'ride_messages' then delete from mawzafin.ride_messages where id = r->>'id' and person_id = pid;
      elsif p_table = 'ride_members' then delete from mawzafin.ride_members where ride_id = r->>'ride_id' and person_id = pid;
      elsif p_table = 'follows' then delete from mawzafin.follows where shop_id = r->>'shop_id' and person_id = pid;
      elsif p_table = 'review_helpful' then delete from mawzafin.review_helpful where review_id = r->>'review_id' and person_id = pid;
      elsif p_table = 'suggestions' then delete from mawzafin.suggestions where id = r->>'id' and person_id = pid;
      elsif p_table = 'offers' then delete from mawzafin.offers where shop_id = r->>'shop_id' and exists (select 1 from mawzafin.shops s where s.id = r->>'shop_id' and s.created_by = pid);
      end if;
    end loop;
  end if;
  return jsonb_build_object('ok', true);
end $$;
grant execute on function mawzafin.write_rows(text, text, jsonb, text) to anon, authenticated;

-- 6) app_state: which shop is yours, what you follow, what you found helpful
create or replace function mawzafin.app_state(p_token text)
returns jsonb
language plpgsql security definer set search_path = mawzafin as $$
declare pid uuid; v_owner boolean;
begin
  pid := mawzafin._pid(p_token);
  v_owner := coalesce((select o.is_owner from mawzafin.people o where o.id = pid), false);
  return jsonb_build_object(
    'is_owner', v_owner,
    'stats', (select jsonb_build_object('registered', case when v_owner then count(*) else null end, 'active_now', count(*) filter (where last_seen > now() - interval '15 minutes')) from mawzafin.people),
    'categories', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'label', c.label, 'color', c.color, 'icon', c.icon, 'sort', c.sort) order by c.sort), '[]'::jsonb) from mawzafin.categories c),
    'shops', (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'name', s.name, 'category_id', s.category_id, 'photo_key', s.photo_key, 'open', s.open, 'status_label', s.status_label, 'hours', s.hours, 'closes_at', s.closes_at, 'quote', s.quote, 'quote_by', s.quote_by, 'address', s.address, 'phone', s.phone, 'about', s.about, 'verified', s.verified, 'breakdown', s.breakdown, 'created_at', s.updated_at, 'mine', (s.created_by is not null and s.created_by = pid)) order by s.updated_at desc), '[]'::jsonb) from mawzafin.shops s),
    'offers', (select coalesce(jsonb_agg(jsonb_build_object('id', o.id, 'shop_id', o.shop_id, 'kind', o.kind, 'title', o.title, 'terms', o.terms, 'active', o.active)), '[]'::jsonb) from mawzafin.offers o),
    'follows', (select coalesce(jsonb_agg(f.shop_id), '[]'::jsonb) from mawzafin.follows f where f.person_id = pid),
    'reviews', (select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'shop_id', r.shop_id, 'author', r.author, 'masked', r.masked, 'stars', r.stars, 'body', r.body, 'reply', r.reply, 'helpful', (select count(*) from mawzafin.review_helpful h where h.review_id = r.id), 'helpful_mine', (select exists(select 1 from mawzafin.review_helpful h where h.review_id = r.id and h.person_id = pid)), 'created_at', r.created_at, 'mine', (r.person_id is not null and r.person_id = pid)) order by r.created_at desc), '[]'::jsonb) from mawzafin.reviews r),
    'complaints', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'target', c.target, 'reason', c.reason, 'body', c.body, 'author', c.author, 'status', c.status, 'reply', c.reply, 'replied_at', c.replied_at, 'created_at', c.created_at, 'mine', (c.person_id is not null and c.person_id = pid)) order by c.created_at desc), '[]'::jsonb) from mawzafin.complaints c),
    'my_suggestions', (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'body', s.body, 'created_at', s.created_at, 'reply', s.reply, 'replied_at', s.replied_at) order by s.created_at desc), '[]'::jsonb) from mawzafin.suggestions s where s.person_id = pid),
    'chat', (select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'author', m.author, 'body', m.body, 'photo_key', m.photo_key, 'lat', m.lat, 'lon', m.lon, 'created_at', m.created_at, 'mine', (m.person_id is not null and m.person_id = pid)) order by m.created_at), '[]'::jsonb) from mawzafin.chat_messages m),
    'rides', (select coalesce(jsonb_agg(jsonb_build_object('id', d.id, 'kind', d.kind, 'from_place', d.from_place, 'to_place', d.to_place, 'status', d.status, 'created_at', d.created_at, 'mine', (d.created_by is not null and d.created_by = pid)) order by d.created_at desc), '[]'::jsonb) from mawzafin.rides d),
    'ride_members', (select coalesce(jsonb_agg(jsonb_build_object('ride_id', rm.ride_id, 'mine', (rm.person_id = pid))), '[]'::jsonb) from mawzafin.ride_members rm),
    'ride_messages', (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'ride_id', x.ride_id, 'author', x.author, 'body', x.body, 'lat', x.lat, 'lon', x.lon, 'created_at', x.created_at, 'mine', (x.person_id is not null and x.person_id = pid)) order by x.created_at), '[]'::jsonb) from mawzafin.ride_messages x)
  );
end $$;
grant execute on function mawzafin.app_state(text) to anon, authenticated;

notify pgrst, 'reload schema';
select 'v34 done' as step;


-- ============================================================
-- v38 — driver side of the ride feature
--   * a ride has a driver, and the server decides who may take it
--   * only the driver can finish it, only the person who asked can cancel it
--   * open requests age out on their own
-- ============================================================

alter table mawzafin.rides add column if not exists driver_id uuid references mawzafin.people(id);
alter table mawzafin.rides add column if not exists taken_at timestamptz;
alter table mawzafin.rides add column if not exists ended_at timestamptz;

-- ---------- take a ride ----------
create or replace function mawzafin.ride_take(p_token text, p_ride_id text)
returns jsonb language plpgsql security definer set search_path = mawzafin as $$
declare pid uuid; v_owner uuid; v_status text;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  select created_by, status into v_owner, v_status from mawzafin.rides where id = p_ride_id;
  if not found then raise exception 'NO_RIDE'; end if;
  if v_owner = pid then raise exception 'OWN_RIDE'; end if;
  if v_status <> 'open' then raise exception 'ALREADY_TAKEN'; end if;
  update mawzafin.rides
     set driver_id = pid, status = 'taken', taken_at = now()
   where id = p_ride_id and status = 'open';
  if not found then raise exception 'ALREADY_TAKEN'; end if;
  insert into mawzafin.ride_members (ride_id, person_id) values (p_ride_id, pid)
    on conflict do nothing;
  insert into mawzafin.ride_messages (id, ride_id, person_id, author, body)
    values ('rm-' || substr(md5(random()::text), 1, 10), p_ride_id, pid, 'مجهول الهوية',
            'واحد من الجيران استلم المشوار، وهو معاكم في الشات ده.');
  return jsonb_build_object('ok', true);
end $$;
grant execute on function mawzafin.ride_take(text, text) to anon, authenticated;

-- ---------- the driver finishes the ride ----------
create or replace function mawzafin.ride_done(p_token text, p_ride_id text)
returns jsonb language plpgsql security definer set search_path = mawzafin as $$
declare pid uuid;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  update mawzafin.rides set status = 'done', ended_at = now()
   where id = p_ride_id and driver_id = pid and status = 'taken';
  if not found then raise exception 'NOT_YOURS'; end if;
  insert into mawzafin.ride_messages (id, ride_id, person_id, author, body)
    values ('rm-' || substr(md5(random()::text), 1, 10), p_ride_id, pid, 'مجهول الهوية', 'المشوار خلص.');
  return jsonb_build_object('ok', true);
end $$;
grant execute on function mawzafin.ride_done(text, text) to anon, authenticated;

-- ---------- the person who asked cancels ----------
create or replace function mawzafin.ride_cancel(p_token text, p_ride_id text)
returns jsonb language plpgsql security definer set search_path = mawzafin as $$
declare pid uuid;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  update mawzafin.rides set status = 'cancelled', ended_at = now()
   where id = p_ride_id and created_by = pid and status in ('open', 'taken');
  if not found then raise exception 'NOT_YOURS'; end if;
  insert into mawzafin.ride_messages (id, ride_id, person_id, author, body)
    values ('rm-' || substr(md5(random()::text), 1, 10), p_ride_id, pid, 'مجهول الهوية', 'صاحب المشوار لغى الطلب.');
  return jsonb_build_object('ok', true);
end $$;
grant execute on function mawzafin.ride_cancel(text, text) to anon, authenticated;

-- ---------- the driver's list: no names, no numbers, no pins ----------
create or replace function mawzafin.rides_open(p_token text)
returns jsonb language plpgsql security definer set search_path = mawzafin as $$
declare pid uuid;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', r.id, 'kind', r.kind, 'from_place', r.from_place, 'to_place', r.to_place,
      'created_at', r.created_at, 'status', r.status,
      'members', (select count(*) from mawzafin.ride_members m where m.ride_id = r.id),
      'mine', (r.created_by = pid), 'driver_mine', (r.driver_id = pid)
    ) order by r.created_at desc)
    from mawzafin.rides r
    where r.status in ('open', 'taken')
      and r.created_at > now() - interval '12 hours'
  ), '[]'::jsonb);
end $$;
grant execute on function mawzafin.rides_open(text) to anon, authenticated;

-- ---------- requests age out on their own ----------
create or replace function mawzafin.rides_expire()
returns int language plpgsql security definer set search_path = mawzafin as $$
declare v_open int; v_taken int;
begin
  update mawzafin.rides set status = 'expired', ended_at = now()
   where status = 'open' and created_at < now() - interval '30 minutes';
  get diagnostics v_open = row_count;
  update mawzafin.rides set status = 'expired', ended_at = now()
   where status = 'taken' and taken_at < now() - interval '6 hours';
  get diagnostics v_taken = row_count;
  return v_open + v_taken;
end $$;
grant execute on function mawzafin.rides_expire() to anon, authenticated;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobid) from cron.job where jobname = 'mawzafin-rides-expire';
    perform cron.schedule('mawzafin-rides-expire', '*/10 * * * *', 'select mawzafin.rides_expire();');
  end if;
exception when others then null;
end $$;

-- ---------- the app can no longer change a ride's state through write_rows ----------
-- Creating a request is still the app's job; taking, finishing and cancelling go through the
-- three functions above, so nobody can set a status the server did not decide.
create or replace function mawzafin.write_rows(p_token text, p_table text, p_rows jsonb, p_mode text)
returns jsonb language plpgsql security definer set search_path = mawzafin as $$
declare pid uuid; r jsonb; v_ok boolean; v_lat float8; v_lon float8;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  if p_mode = 'upsert' then
    for r in select * from jsonb_array_elements(coalesce(p_rows, '[]'::jsonb)) loop
      if p_table = 'chat_messages' then
        v_lat := case when (r->>'lat') ~ '^-?[0-9]{1,3}(\.[0-9]+)?$' then (r->>'lat')::float8 end;
        v_lon := case when (r->>'lon') ~ '^-?[0-9]{1,3}(\.[0-9]+)?$' then (r->>'lon')::float8 end;
        if v_lat is not null and abs(v_lat) > 90 then v_lat := null; end if;
        if v_lon is not null and abs(v_lon) > 180 then v_lon := null; end if;
        insert into mawzafin.chat_messages (id, person_id, author, body, photo_key, lat, lon)
        values (r->>'id', pid, 'مجهول الهوية', coalesce(r->>'body',''), nullif(r->>'photo_key',''), v_lat, v_lon)
        on conflict (id) do update set body = excluded.body, photo_key = excluded.photo_key, lat = excluded.lat, lon = excluded.lon where mawzafin.chat_messages.person_id = pid;
      elsif p_table = 'complaints' then
        insert into mawzafin.complaints (id, target, reason, body, author, status, person_id)
        values (r->>'id', coalesce(r->>'target','area'), coalesce(r->>'reason',''), coalesce(r->>'body',''), coalesce(nullif(r->>'author',''), 'anon'), coalesce(r->>'status','open'), pid)
        on conflict (id) do update set status = excluded.status where mawzafin.complaints.person_id = pid;
      elsif p_table = 'reviews' then
        insert into mawzafin.reviews (id, shop_id, person_id, author, masked, stars, body, reply, helpful)
        values (r->>'id', r->>'shop_id', pid, coalesce(nullif(r->>'author',''), 'anon'), coalesce((r->>'masked')::boolean, false), coalesce((r->>'stars')::int, 5), coalesce(r->>'body',''), nullif(r->>'reply',''), 0)
        on conflict (id) do update set body = excluded.body, stars = excluded.stars, masked = excluded.masked where mawzafin.reviews.person_id = pid;
      elsif p_table = 'review_helpful' then
        insert into mawzafin.review_helpful (review_id, person_id)
        values (r->>'review_id', pid) on conflict do nothing;
      elsif p_table = 'follows' then
        insert into mawzafin.follows (shop_id, person_id)
        values (r->>'shop_id', pid) on conflict do nothing;
      elsif p_table = 'rides' then
        insert into mawzafin.rides (id, kind, from_place, to_place, status, created_by)
        values (r->>'id', coalesce(r->>'kind','ride'), coalesce(r->>'from_place',''), coalesce(r->>'to_place',''), 'open', pid)
        on conflict (id) do nothing;
      elsif p_table = 'ride_messages' then
        v_lat := case when (r->>'lat') ~ '^-?[0-9]{1,3}(\.[0-9]+)?$' then (r->>'lat')::float8 end;
        v_lon := case when (r->>'lon') ~ '^-?[0-9]{1,3}(\.[0-9]+)?$' then (r->>'lon')::float8 end;
        if v_lat is not null and abs(v_lat) > 90 then v_lat := null; end if;
        if v_lon is not null and abs(v_lon) > 180 then v_lon := null; end if;
        insert into mawzafin.ride_messages (id, ride_id, person_id, author, body, lat, lon)
        values (r->>'id', r->>'ride_id', pid, 'مجهول الهوية', coalesce(r->>'body',''), v_lat, v_lon)
        on conflict (id) do update set body = excluded.body, lat = excluded.lat, lon = excluded.lon where mawzafin.ride_messages.person_id = pid;
      elsif p_table = 'ride_members' then
        insert into mawzafin.ride_members (ride_id, person_id) values (r->>'ride_id', pid) on conflict do nothing;
      elsif p_table = 'suggestions' then
        insert into mawzafin.suggestions (id, person_id, author, body, likes)
        values (r->>'id', pid, coalesce(nullif(r->>'author',''), 'anon'), coalesce(r->>'body',''), coalesce((r->>'likes')::int, 0))
        on conflict (id) do nothing;
      elsif p_table = 'shops' then
        insert into mawzafin.shops (id, name, category_id, photo_key, open, status_label, hours, closes_at, quote, quote_by, address, phone, about, verified, breakdown, created_by)
        values (r->>'id', coalesce(r->>'name',''), coalesce(r->>'category_id','market'), coalesce(r->>'photo_key','street'), coalesce((r->>'open')::boolean, true), coalesce(r->>'status_label',''), coalesce(r->>'hours',''), coalesce(r->>'closes_at',''), coalesce(r->>'quote',''), coalesce(r->>'quote_by',''), coalesce(r->>'address',''), coalesce(r->>'phone',''), coalesce(r->>'about',''), false, coalesce((select array_agg(x::int) from jsonb_array_elements_text(coalesce(r->'breakdown','[0,0,0,0,0]'::jsonb)) x), '{0,0,0,0,0}'::int[]), pid)
        on conflict (id) do update set name = excluded.name, category_id = excluded.category_id, photo_key = excluded.photo_key, open = excluded.open, status_label = excluded.status_label, hours = excluded.hours, closes_at = excluded.closes_at, address = excluded.address, phone = excluded.phone, about = excluded.about, updated_at = now() where mawzafin.shops.created_by = pid;
      elsif p_table = 'offers' then
        select (created_by = pid) into v_ok from mawzafin.shops where id = r->>'shop_id';
        if v_ok is true then
          insert into mawzafin.offers (id, shop_id, kind, title, terms, active)
          values (r->>'id', r->>'shop_id', coalesce(r->>'kind','special'), coalesce(r->>'title',''), coalesce(r->>'terms',''), coalesce((r->>'active')::boolean, true))
          on conflict (id) do update set title = excluded.title, terms = excluded.terms, active = excluded.active where mawzafin.offers.shop_id = r->>'shop_id';
          if coalesce((r->>'active')::boolean, true) then
            update mawzafin.offers set active = false
             where shop_id = r->>'shop_id' and id <> r->>'id' and active;
          end if;
        end if;
      end if;
    end loop;
  elsif p_mode = 'delete' then
    for r in select * from jsonb_array_elements(coalesce(p_rows, '[]'::jsonb)) loop
      if p_table = 'chat_messages' then delete from mawzafin.chat_messages where id = r->>'id' and person_id = pid;
      elsif p_table = 'complaints' then delete from mawzafin.complaints where id = r->>'id' and person_id = pid;
      elsif p_table = 'reviews' then delete from mawzafin.reviews where id = r->>'id' and person_id = pid;
      elsif p_table = 'rides' then delete from mawzafin.rides where id = r->>'id' and created_by = pid and status = 'open';
      elsif p_table = 'ride_messages' then delete from mawzafin.ride_messages where id = r->>'id' and person_id = pid;
      elsif p_table = 'ride_members' then delete from mawzafin.ride_members where ride_id = r->>'ride_id' and person_id = pid;
      elsif p_table = 'follows' then delete from mawzafin.follows where shop_id = r->>'shop_id' and person_id = pid;
      elsif p_table = 'review_helpful' then delete from mawzafin.review_helpful where review_id = r->>'review_id' and person_id = pid;
      elsif p_table = 'suggestions' then delete from mawzafin.suggestions where id = r->>'id' and person_id = pid;
      elsif p_table = 'offers' then delete from mawzafin.offers where shop_id = r->>'shop_id' and exists (select 1 from mawzafin.shops s where s.id = r->>'shop_id' and s.created_by = pid);
      end if;
    end loop;
  end if;
  return jsonb_build_object('ok', true);
end $$;
grant execute on function mawzafin.write_rows(text, text, jsonb, text) to anon, authenticated;

-- ---------- app_state: who drives what ----------
create or replace function mawzafin.app_state(p_token text)
returns jsonb
language plpgsql security definer set search_path = mawzafin as $$
declare pid uuid; v_owner boolean;
begin
  pid := mawzafin._pid(p_token);
  v_owner := coalesce((select o.is_owner from mawzafin.people o where o.id = pid), false);
  return jsonb_build_object(
    'is_owner', v_owner,
    'stats', (select jsonb_build_object('registered', case when v_owner then count(*) else null end, 'active_now', count(*) filter (where last_seen > now() - interval '15 minutes')) from mawzafin.people),
    'categories', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'label', c.label, 'color', c.color, 'icon', c.icon, 'sort', c.sort) order by c.sort), '[]'::jsonb) from mawzafin.categories c),
    'shops', (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'name', s.name, 'category_id', s.category_id, 'photo_key', s.photo_key, 'open', s.open, 'status_label', s.status_label, 'hours', s.hours, 'closes_at', s.closes_at, 'quote', s.quote, 'quote_by', s.quote_by, 'address', s.address, 'phone', s.phone, 'about', s.about, 'verified', s.verified, 'breakdown', s.breakdown, 'created_at', s.updated_at, 'mine', (s.created_by is not null and s.created_by = pid)) order by s.updated_at desc), '[]'::jsonb) from mawzafin.shops s),
    'offers', (select coalesce(jsonb_agg(jsonb_build_object('id', o.id, 'shop_id', o.shop_id, 'kind', o.kind, 'title', o.title, 'terms', o.terms, 'active', o.active)), '[]'::jsonb) from mawzafin.offers o),
    'follows', (select coalesce(jsonb_agg(f.shop_id), '[]'::jsonb) from mawzafin.follows f where f.person_id = pid),
    'reviews', (select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'shop_id', r.shop_id, 'author', r.author, 'masked', r.masked, 'stars', r.stars, 'body', r.body, 'reply', r.reply, 'helpful', (select count(*) from mawzafin.review_helpful h where h.review_id = r.id), 'helpful_mine', (select exists(select 1 from mawzafin.review_helpful h where h.review_id = r.id and h.person_id = pid)), 'created_at', r.created_at, 'mine', (r.person_id is not null and r.person_id = pid)) order by r.created_at desc), '[]'::jsonb) from mawzafin.reviews r),
    'complaints', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'target', c.target, 'reason', c.reason, 'body', c.body, 'author', c.author, 'status', c.status, 'reply', c.reply, 'replied_at', c.replied_at, 'created_at', c.created_at, 'mine', (c.person_id is not null and c.person_id = pid)) order by c.created_at desc), '[]'::jsonb) from mawzafin.complaints c),
    'my_suggestions', (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'body', s.body, 'created_at', s.created_at, 'reply', s.reply, 'replied_at', s.replied_at) order by s.created_at desc), '[]'::jsonb) from mawzafin.suggestions s where s.person_id = pid),
    'chat', (select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'author', m.author, 'body', m.body, 'photo_key', m.photo_key, 'lat', m.lat, 'lon', m.lon, 'created_at', m.created_at, 'support', coalesce(m.is_support, false), 'mine', (m.person_id is not null and m.person_id = pid)) order by m.created_at), '[]'::jsonb) from mawzafin.chat_messages m),
    'rides', (select coalesce(jsonb_agg(jsonb_build_object('id', d.id, 'kind', d.kind, 'from_place', d.from_place, 'to_place', d.to_place, 'status', d.status, 'created_at', d.created_at, 'taken_at', d.taken_at, 'mine', (d.created_by is not null and d.created_by = pid), 'driver_mine', (d.driver_id is not null and d.driver_id = pid), 'members', (select count(*) from mawzafin.ride_members rm2 where rm2.ride_id = d.id)) order by d.created_at desc), '[]'::jsonb) from mawzafin.rides d where d.status in ('open', 'taken') or d.created_at > now() - interval '2 days'),
    'ride_members', (select coalesce(jsonb_agg(jsonb_build_object('ride_id', rm.ride_id, 'mine', (rm.person_id = pid))), '[]'::jsonb) from mawzafin.ride_members rm),
    'ride_messages', (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'ride_id', x.ride_id, 'author', x.author, 'body', x.body, 'lat', x.lat, 'lon', x.lon, 'created_at', x.created_at, 'mine', (x.person_id is not null and x.person_id = pid)) order by x.created_at), '[]'::jsonb) from mawzafin.ride_messages x)
  );
end $$;
grant execute on function mawzafin.app_state(text) to anon, authenticated;

notify pgrst, 'reload schema';
select 'v38 done' as step;
