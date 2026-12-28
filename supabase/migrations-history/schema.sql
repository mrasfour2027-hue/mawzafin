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
