-- Mawzafin / الموظفين — schema mawzafin, full DDL dump (generated 2026-12-22 14:52:17.736377+00)
create schema if not exists mawzafin;
grant usage on schema mawzafin to anon, authenticated, service_role;

create sequence if not exists mawzafin.ask_messages_id_seq;
create sequence if not exists mawzafin.code_attempts_id_seq;
create sequence if not exists mawzafin.live_signal_id_seq;
create sequence if not exists mawzafin.push_log_id_seq;
create sequence if not exists mawzafin.sign_in_log_id_seq;
create sequence if not exists mawzafin.tg_outbox_id_seq;

create table if not exists mawzafin.ad_slot (
  id integer not null,
  title text not null default 'ضع إعلانك هنا'::text,
  subtitle text not null default ''::text,
  updated_at timestamp with time zone not null default now(),
  media_kind text not null default 'none'::text,
  media_url text
);
alter table mawzafin.ad_slot enable row level security;
create table if not exists mawzafin.ask_messages (
  id bigint not null default nextval('mawzafin.ask_messages_id_seq'::regclass),
  request_id text not null,
  from_owner boolean not null default false,
  body text not null,
  seen_by_owner boolean not null default false,
  seen_by_person boolean not null default false,
  created_at timestamp with time zone not null default now(),
  deleted_at timestamp with time zone,
  deleted_by uuid
);
alter table mawzafin.ask_messages enable row level security;
create table if not exists mawzafin.categories (
  id text not null,
  label text not null,
  color text,
  icon text,
  sort integer not null default 0
);
alter table mawzafin.categories enable row level security;
create table if not exists mawzafin.chat_ai_attempts (
  message_id text not null,
  attempts integer not null default 1,
  last_at timestamp with time zone not null default now()
);
alter table mawzafin.chat_ai_attempts enable row level security;
create table if not exists mawzafin.chat_ai_config (
  id integer not null default 1,
  url text,
  secret text
);
alter table mawzafin.chat_ai_config enable row level security;
create table if not exists mawzafin.chat_ai_replies (
  id uuid not null default gen_random_uuid(),
  message_id text not null,
  person_id uuid,
  outcome text not null,
  reason text,
  reply_id text,
  created_at timestamp with time zone not null default now()
);
alter table mawzafin.chat_ai_replies enable row level security;
create table if not exists mawzafin.chat_dm_messages (
  id text not null,
  dm_id text not null,
  from_person uuid not null,
  body text not null,
  created_at timestamp with time zone not null default now(),
  seen_by_a boolean not null default false,
  seen_by_b boolean not null default false,
  deleted_at timestamp with time zone,
  deleted_by uuid
);
alter table mawzafin.chat_dm_messages enable row level security;
create table if not exists mawzafin.chat_dms (
  id text not null,
  a uuid not null,
  b uuid not null,
  created_at timestamp with time zone not null default now(),
  last_at timestamp with time zone not null default now()
);
alter table mawzafin.chat_dms enable row level security;
create table if not exists mawzafin.chat_messages (
  id text not null,
  person_id uuid,
  author text,
  body text not null,
  photo_key text,
  created_at timestamp with time zone not null default now(),
  lat double precision,
  lon double precision,
  is_support boolean not null default false,
  deleted_at timestamp with time zone,
  deleted_by uuid,
  media_kind text
);
alter table mawzafin.chat_messages enable row level security;
create table if not exists mawzafin.chat_reads (
  person_id uuid not null,
  last_at timestamp with time zone not null default now()
);
alter table mawzafin.chat_reads enable row level security;
create table if not exists mawzafin.chat_typing (
  scope text not null,
  person_id uuid not null,
  at timestamp with time zone not null default now()
);
alter table mawzafin.chat_typing enable row level security;
create table if not exists mawzafin.code_attempts (
  id bigint not null default nextval('mawzafin.code_attempts_id_seq'::regclass),
  ok boolean not null,
  at timestamp with time zone not null default now(),
  ip text
);
alter table mawzafin.code_attempts enable row level security;
create table if not exists mawzafin.complaints (
  id text not null,
  target text,
  reason text,
  body text,
  person_id uuid,
  author text,
  status text not null default 'open'::text,
  created_at timestamp with time zone not null default now(),
  reply text,
  replied_at timestamp with time zone
);
alter table mawzafin.complaints enable row level security;
create table if not exists mawzafin.daily_prices (
  key text not null,
  section text not null,
  label_ar text not null,
  unit_ar text,
  min_value numeric,
  max_value numeric,
  single_value numeric,
  source_name text not null,
  source_url text,
  source_updated_at timestamp with time zone not null,
  fetched_at timestamp with time zone not null default now(),
  sort_order integer not null default 0
);
alter table mawzafin.daily_prices enable row level security;
create table if not exists mawzafin.driver_requests (
  id text not null,
  registration_id text not null,
  person_id uuid not null,
  body text not null,
  seen boolean not null default false,
  created_at timestamp with time zone not null default now()
);
alter table mawzafin.driver_requests enable row level security;
create table if not exists mawzafin.drivers (
  person_id uuid not null,
  vehicle text not null default 'any'::text,
  updated_at timestamp with time zone not null default now()
);
alter table mawzafin.drivers enable row level security;
create table if not exists mawzafin.follows (
  shop_id text not null,
  person_id uuid not null,
  created_at timestamp with time zone not null default now()
);
alter table mawzafin.follows enable row level security;
create table if not exists mawzafin.live_signal (
  id bigint not null default nextval('mawzafin.live_signal_id_seq'::regclass),
  at timestamp with time zone not null default now(),
  table_name text
);
alter table mawzafin.live_signal enable row level security;
create table if not exists mawzafin.market_ads (
  id text not null,
  person_id uuid not null,
  title text not null,
  body text not null default ''::text,
  price text not null default ''::text,
  category text not null default 'حاجات تانية'::text,
  area text not null default ''::text,
  photo_key text,
  status text not null default 'active'::text,
  created_at timestamp with time zone not null default now(),
  updated_at timestamp with time zone not null default now(),
  phone text not null default ''::text
);
alter table mawzafin.market_ads enable row level security;
create table if not exists mawzafin.market_asks (
  id text not null,
  ad_id text not null,
  person_id uuid not null,
  body text not null,
  seen boolean not null default false,
  created_at timestamp with time zone not null default now()
);
alter table mawzafin.market_asks enable row level security;
create table if not exists mawzafin.notif_seen (
  person_id uuid not null,
  seen_at timestamp with time zone not null default now()
);
alter table mawzafin.notif_seen enable row level security;
create table if not exists mawzafin.offers (
  id text not null,
  shop_id text not null,
  kind text not null default 'today'::text,
  title text not null,
  terms text,
  active boolean not null default true,
  created_at timestamp with time zone not null default now()
);
alter table mawzafin.offers enable row level security;
create table if not exists mawzafin.people (
  id uuid not null default gen_random_uuid(),
  name text not null,
  created_at timestamp with time zone not null default now(),
  last_seen timestamp with time zone not null default now(),
  token_hash text,
  is_owner boolean not null default false,
  photo_key text,
  phone text
);
alter table mawzafin.people enable row level security;
create table if not exists mawzafin.push_log (
  id bigint not null default nextval('mawzafin.push_log_id_seq'::regclass),
  person_id uuid,
  kind text not null,
  detail text,
  at timestamp with time zone not null default now()
);
alter table mawzafin.push_log enable row level security;
create table if not exists mawzafin.push_sent (
  kind text not null,
  ref text not null,
  at timestamp with time zone not null default now()
);
alter table mawzafin.push_sent enable row level security;
create table if not exists mawzafin.push_tokens (
  person_id uuid not null,
  fcm_token text not null,
  platform text not null default 'android'::text,
  updated_at timestamp with time zone not null default now()
);
alter table mawzafin.push_tokens enable row level security;
create table if not exists mawzafin.reg_messages (
  id text not null,
  person_id uuid not null,
  from_owner boolean not null default false,
  body text not null,
  seen_by_owner boolean not null default false,
  seen_by_person boolean not null default false,
  created_at timestamp with time zone not null default now()
);
alter table mawzafin.reg_messages enable row level security;
create table if not exists mawzafin.reg_threads (
  person_id uuid not null,
  last_at timestamp with time zone not null default now(),
  created_at timestamp with time zone not null default now()
);
alter table mawzafin.reg_threads enable row level security;
create table if not exists mawzafin.registrations (
  id text not null,
  person_id uuid not null,
  kind text not null,
  name text not null,
  phone text not null,
  data jsonb not null default '{}'::jsonb,
  created_at timestamp with time zone not null default now(),
  available boolean not null default true
);
alter table mawzafin.registrations enable row level security;
create table if not exists mawzafin.requests (
  id text not null,
  person_id uuid not null,
  body text not null,
  state text not null default 'new'::text,
  reply text,
  replied_at timestamp with time zone,
  created_at timestamp with time zone not null default now()
);
alter table mawzafin.requests enable row level security;
create table if not exists mawzafin.review_helpful (
  review_id text not null,
  person_id uuid not null,
  created_at timestamp with time zone not null default now()
);
alter table mawzafin.review_helpful enable row level security;
create table if not exists mawzafin.reviews (
  id text not null,
  shop_id text not null,
  person_id uuid,
  author text,
  masked boolean not null default true,
  stars integer not null,
  body text,
  photo_key text,
  reply text,
  helpful integer not null default 0,
  created_at timestamp with time zone not null default now(),
  replied_at timestamp with time zone
);
alter table mawzafin.reviews enable row level security;
create table if not exists mawzafin.revoked_tokens (
  token_hash text not null,
  revoked_at timestamp with time zone not null default now()
);
create table if not exists mawzafin.ride_members (
  ride_id text not null,
  person_id uuid not null,
  joined_at timestamp with time zone not null default now()
);
alter table mawzafin.ride_members enable row level security;
create table if not exists mawzafin.ride_messages (
  id text not null,
  ride_id text not null,
  person_id uuid,
  author text,
  body text not null,
  created_at timestamp with time zone not null default now(),
  lat double precision,
  lon double precision,
  deleted_at timestamp with time zone,
  deleted_by uuid
);
alter table mawzafin.ride_messages enable row level security;
create table if not exists mawzafin.rides (
  id text not null,
  kind text not null,
  from_place text not null,
  to_place text not null,
  status text not null default 'open'::text,
  created_by uuid,
  created_at timestamp with time zone not null default now(),
  driver_id uuid,
  taken_at timestamp with time zone,
  ended_at timestamp with time zone,
  fare integer
);
alter table mawzafin.rides enable row level security;
create table if not exists mawzafin.settings (
  key text not null,
  value text not null
);
alter table mawzafin.settings enable row level security;
create table if not exists mawzafin.shop_messages (
  id text not null,
  thread_id text not null,
  from_person uuid,
  from_owner boolean not null default false,
  body text not null,
  created_at timestamp with time zone not null default now(),
  seen_by_customer boolean not null default false,
  seen_by_owner boolean not null default false,
  photo text,
  deleted_at timestamp with time zone,
  deleted_by uuid
);
alter table mawzafin.shop_messages enable row level security;
create table if not exists mawzafin.shop_photos (
  id text not null,
  shop_id text not null,
  kind text not null,
  path text not null,
  thumb_path text,
  width integer,
  height integer,
  bytes integer,
  "position" integer not null default 0,
  created_by uuid,
  created_at timestamp with time zone not null default now()
);
alter table mawzafin.shop_photos enable row level security;
create table if not exists mawzafin.shop_threads (
  id text not null,
  shop_id text not null,
  customer_id uuid not null,
  created_at timestamp with time zone not null default now(),
  last_at timestamp with time zone not null default now()
);
alter table mawzafin.shop_threads enable row level security;
create table if not exists mawzafin.shops (
  id text not null,
  name text not null,
  category_id text,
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
  breakdown integer[] not null default '{0,0,0,0,0}'::integer[],
  owner_name text,
  created_by uuid,
  updated_at timestamp with time zone not null default now(),
  lat double precision,
  lon double precision
);
alter table mawzafin.shops enable row level security;
create table if not exists mawzafin.sign_in_log (
  id bigint not null default nextval('mawzafin.sign_in_log_id_seq'::regclass),
  at timestamp with time zone not null default now(),
  name text,
  token_hash text,
  ip text,
  ua text,
  outcome text
);
create table if not exists mawzafin.suggestions (
  id text not null,
  person_id uuid,
  author text,
  body text not null,
  likes integer not null default 0,
  created_at timestamp with time zone not null default now(),
  reply text,
  replied_at timestamp with time zone
);
alter table mawzafin.suggestions enable row level security;
create table if not exists mawzafin.support_ai_config (
  id integer not null default 1,
  url text,
  secret text
);
alter table mawzafin.support_ai_config enable row level security;
create table if not exists mawzafin.support_messages (
  id text not null default ('sm-'::text || replace((gen_random_uuid())::text, '-'::text, ''::text)),
  person_id uuid not null,
  from_owner boolean not null default false,
  body text not null,
  created_at timestamp with time zone not null default now(),
  seen_by_owner boolean not null default false,
  seen_by_person boolean not null default false,
  photo_key text
);
alter table mawzafin.support_messages enable row level security;
create table if not exists mawzafin.support_threads (
  person_id uuid not null,
  last_at timestamp with time zone not null default now(),
  created_at timestamp with time zone not null default now()
);
alter table mawzafin.support_threads enable row level security;
create table if not exists mawzafin.tg_outbox (
  id bigint not null default nextval('mawzafin.tg_outbox_id_seq'::regclass),
  kind text not null,
  section text not null,
  title text not null,
  details text,
  price text,
  poster text,
  tapper uuid,
  tapper_name text,
  message text not null,
  status text not null default 'pending'::text,
  attempts integer not null default 0,
  error text,
  created_at timestamp with time zone not null default now(),
  sent_at timestamp with time zone
);
alter table mawzafin.tg_outbox enable row level security;

alter table mawzafin.ad_slot add constraint ad_slot_kind_check CHECK ((media_kind = ANY (ARRAY['none'::text, 'image'::text, 'video'::text])));
alter table mawzafin.ad_slot add constraint ad_slot_pkey PRIMARY KEY (id);
alter table mawzafin.ad_slot add constraint ad_slot_single CHECK ((id = 1));
alter table mawzafin.ask_messages add constraint ask_messages_pkey PRIMARY KEY (id);
alter table mawzafin.categories add constraint categories_pkey PRIMARY KEY (id);
alter table mawzafin.chat_ai_attempts add constraint chat_ai_attempts_message_id_fkey FOREIGN KEY (message_id) REFERENCES mawzafin.chat_messages(id) ON DELETE CASCADE;
alter table mawzafin.chat_ai_attempts add constraint chat_ai_attempts_pkey PRIMARY KEY (message_id);
alter table mawzafin.chat_ai_config add constraint chat_ai_config_pkey PRIMARY KEY (id);
alter table mawzafin.chat_ai_replies add constraint chat_ai_replies_message_id_fkey FOREIGN KEY (message_id) REFERENCES mawzafin.chat_messages(id) ON DELETE CASCADE;
alter table mawzafin.chat_ai_replies add constraint chat_ai_replies_message_id_key UNIQUE (message_id);
alter table mawzafin.chat_ai_replies add constraint chat_ai_replies_person_id_fkey FOREIGN KEY (person_id) REFERENCES mawzafin.people(id) ON DELETE SET NULL;
alter table mawzafin.chat_ai_replies add constraint chat_ai_replies_pkey PRIMARY KEY (id);
alter table mawzafin.chat_ai_replies add constraint chat_ai_replies_reply_id_fkey FOREIGN KEY (reply_id) REFERENCES mawzafin.chat_messages(id) ON DELETE SET NULL;
alter table mawzafin.chat_dm_messages add constraint chat_dm_messages_dm_id_fkey FOREIGN KEY (dm_id) REFERENCES mawzafin.chat_dms(id) ON DELETE CASCADE;
alter table mawzafin.chat_dm_messages add constraint chat_dm_messages_pkey PRIMARY KEY (id);
alter table mawzafin.chat_dms add constraint chat_dms_pkey PRIMARY KEY (id);
alter table mawzafin.chat_messages add constraint chat_messages_person_id_fkey FOREIGN KEY (person_id) REFERENCES mawzafin.people(id);
alter table mawzafin.chat_messages add constraint chat_messages_pkey PRIMARY KEY (id);
alter table mawzafin.chat_reads add constraint chat_reads_pkey PRIMARY KEY (person_id);
alter table mawzafin.chat_typing add constraint chat_typing_pkey PRIMARY KEY (scope, person_id);
alter table mawzafin.code_attempts add constraint code_attempts_pkey PRIMARY KEY (id);
alter table mawzafin.complaints add constraint complaints_body_not_blank CHECK ((length(btrim(COALESCE(body, ''::text))) > 0));
alter table mawzafin.complaints add constraint complaints_person_id_fkey FOREIGN KEY (person_id) REFERENCES mawzafin.people(id);
alter table mawzafin.complaints add constraint complaints_pkey PRIMARY KEY (id);
alter table mawzafin.daily_prices add constraint daily_prices_pkey PRIMARY KEY (key);
alter table mawzafin.driver_requests add constraint driver_requests_person_id_fkey FOREIGN KEY (person_id) REFERENCES mawzafin.people(id) ON DELETE CASCADE;
alter table mawzafin.driver_requests add constraint driver_requests_pkey PRIMARY KEY (id);
alter table mawzafin.driver_requests add constraint driver_requests_registration_id_fkey FOREIGN KEY (registration_id) REFERENCES mawzafin.registrations(id) ON DELETE CASCADE;
alter table mawzafin.drivers add constraint drivers_person_id_fkey FOREIGN KEY (person_id) REFERENCES mawzafin.people(id) ON DELETE CASCADE;
alter table mawzafin.drivers add constraint drivers_pkey PRIMARY KEY (person_id);
alter table mawzafin.drivers add constraint drivers_vehicle_check CHECK ((vehicle = ANY (ARRAY['tuktuk'::text, 'taxi'::text, 'car'::text, 'any'::text])));
alter table mawzafin.follows add constraint follows_person_id_fkey FOREIGN KEY (person_id) REFERENCES mawzafin.people(id) ON DELETE CASCADE;
alter table mawzafin.follows add constraint follows_pkey PRIMARY KEY (shop_id, person_id);
alter table mawzafin.follows add constraint follows_shop_id_fkey FOREIGN KEY (shop_id) REFERENCES mawzafin.shops(id) ON DELETE CASCADE;
alter table mawzafin.live_signal add constraint live_signal_pkey PRIMARY KEY (id);
alter table mawzafin.market_ads add constraint market_ads_person_id_fkey FOREIGN KEY (person_id) REFERENCES mawzafin.people(id) ON DELETE CASCADE;
alter table mawzafin.market_ads add constraint market_ads_pkey PRIMARY KEY (id);
alter table mawzafin.market_asks add constraint market_asks_ad_id_fkey FOREIGN KEY (ad_id) REFERENCES mawzafin.market_ads(id) ON DELETE CASCADE;
alter table mawzafin.market_asks add constraint market_asks_person_id_fkey FOREIGN KEY (person_id) REFERENCES mawzafin.people(id) ON DELETE CASCADE;
alter table mawzafin.market_asks add constraint market_asks_pkey PRIMARY KEY (id);
alter table mawzafin.notif_seen add constraint notif_seen_person_id_fkey FOREIGN KEY (person_id) REFERENCES mawzafin.people(id) ON DELETE CASCADE;
alter table mawzafin.notif_seen add constraint notif_seen_pkey PRIMARY KEY (person_id);
alter table mawzafin.offers add constraint offers_pkey PRIMARY KEY (id);
alter table mawzafin.offers add constraint offers_shop_id_fkey FOREIGN KEY (shop_id) REFERENCES mawzafin.shops(id) ON DELETE CASCADE;
alter table mawzafin.people add constraint people_pkey PRIMARY KEY (id);
alter table mawzafin.push_log add constraint push_log_pkey PRIMARY KEY (id);
alter table mawzafin.push_sent add constraint push_sent_pkey PRIMARY KEY (kind, ref);
alter table mawzafin.push_tokens add constraint push_tokens_person_id_fkey FOREIGN KEY (person_id) REFERENCES mawzafin.people(id) ON DELETE CASCADE;
alter table mawzafin.push_tokens add constraint push_tokens_pkey PRIMARY KEY (person_id);
alter table mawzafin.reg_messages add constraint reg_messages_person_id_fkey FOREIGN KEY (person_id) REFERENCES mawzafin.people(id) ON DELETE CASCADE;
alter table mawzafin.reg_messages add constraint reg_messages_pkey PRIMARY KEY (id);
alter table mawzafin.reg_threads add constraint reg_threads_person_id_fkey FOREIGN KEY (person_id) REFERENCES mawzafin.people(id) ON DELETE CASCADE;
alter table mawzafin.reg_threads add constraint reg_threads_pkey PRIMARY KEY (person_id);
alter table mawzafin.registrations add constraint registrations_kind_check CHECK ((kind = ANY (ARRAY['driver'::text, 'teacher'::text, 'seek'::text, 'sell'::text, 'buy'::text])));
alter table mawzafin.registrations add constraint registrations_person_id_fkey FOREIGN KEY (person_id) REFERENCES mawzafin.people(id) ON DELETE CASCADE;
alter table mawzafin.registrations add constraint registrations_pkey PRIMARY KEY (id);
alter table mawzafin.requests add constraint requests_person_id_fkey FOREIGN KEY (person_id) REFERENCES mawzafin.people(id) ON DELETE CASCADE;
alter table mawzafin.requests add constraint requests_pkey PRIMARY KEY (id);
alter table mawzafin.requests add constraint requests_state_check CHECK ((state = ANY (ARRAY['new'::text, 'doing'::text, 'done'::text])));
alter table mawzafin.review_helpful add constraint review_helpful_person_id_fkey FOREIGN KEY (person_id) REFERENCES mawzafin.people(id) ON DELETE CASCADE;
alter table mawzafin.review_helpful add constraint review_helpful_pkey PRIMARY KEY (review_id, person_id);
alter table mawzafin.review_helpful add constraint review_helpful_review_id_fkey FOREIGN KEY (review_id) REFERENCES mawzafin.reviews(id) ON DELETE CASCADE;
alter table mawzafin.reviews add constraint reviews_person_id_fkey FOREIGN KEY (person_id) REFERENCES mawzafin.people(id);
alter table mawzafin.reviews add constraint reviews_pkey PRIMARY KEY (id);
alter table mawzafin.reviews add constraint reviews_shop_id_fkey FOREIGN KEY (shop_id) REFERENCES mawzafin.shops(id) ON DELETE CASCADE;
alter table mawzafin.reviews add constraint reviews_stars_check CHECK (((stars >= 1) AND (stars <= 5)));
alter table mawzafin.revoked_tokens add constraint revoked_tokens_pkey PRIMARY KEY (token_hash);
alter table mawzafin.ride_members add constraint ride_members_person_id_fkey FOREIGN KEY (person_id) REFERENCES mawzafin.people(id);
alter table mawzafin.ride_members add constraint ride_members_pkey PRIMARY KEY (ride_id, person_id);
alter table mawzafin.ride_members add constraint ride_members_ride_id_fkey FOREIGN KEY (ride_id) REFERENCES mawzafin.rides(id) ON DELETE CASCADE;
alter table mawzafin.ride_messages add constraint ride_messages_person_id_fkey FOREIGN KEY (person_id) REFERENCES mawzafin.people(id);
alter table mawzafin.ride_messages add constraint ride_messages_pkey PRIMARY KEY (id);
alter table mawzafin.ride_messages add constraint ride_messages_ride_id_fkey FOREIGN KEY (ride_id) REFERENCES mawzafin.rides(id) ON DELETE CASCADE;
alter table mawzafin.rides add constraint rides_created_by_fkey FOREIGN KEY (created_by) REFERENCES mawzafin.people(id);
alter table mawzafin.rides add constraint rides_driver_id_fkey FOREIGN KEY (driver_id) REFERENCES mawzafin.people(id);
alter table mawzafin.rides add constraint rides_fare_check CHECK (((fare IS NULL) OR ((fare > 0) AND (fare <= 1000))));
alter table mawzafin.rides add constraint rides_pkey PRIMARY KEY (id);
alter table mawzafin.settings add constraint settings_pkey PRIMARY KEY (key);
alter table mawzafin.shop_messages add constraint shop_messages_from_person_fkey FOREIGN KEY (from_person) REFERENCES mawzafin.people(id) ON DELETE SET NULL;
alter table mawzafin.shop_messages add constraint shop_messages_pkey PRIMARY KEY (id);
alter table mawzafin.shop_messages add constraint shop_messages_thread_id_fkey FOREIGN KEY (thread_id) REFERENCES mawzafin.shop_threads(id) ON DELETE CASCADE;
alter table mawzafin.shop_photos add constraint shop_photos_created_by_fkey FOREIGN KEY (created_by) REFERENCES mawzafin.people(id);
alter table mawzafin.shop_photos add constraint shop_photos_kind_check CHECK ((kind = ANY (ARRAY['cover'::text, 'menu'::text])));
alter table mawzafin.shop_photos add constraint shop_photos_pkey PRIMARY KEY (id);
alter table mawzafin.shop_photos add constraint shop_photos_shop_id_fkey FOREIGN KEY (shop_id) REFERENCES mawzafin.shops(id) ON DELETE CASCADE;
alter table mawzafin.shop_threads add constraint shop_threads_customer_id_fkey FOREIGN KEY (customer_id) REFERENCES mawzafin.people(id) ON DELETE CASCADE;
alter table mawzafin.shop_threads add constraint shop_threads_pkey PRIMARY KEY (id);
alter table mawzafin.shop_threads add constraint shop_threads_shop_id_customer_id_key UNIQUE (shop_id, customer_id);
alter table mawzafin.shop_threads add constraint shop_threads_shop_id_fkey FOREIGN KEY (shop_id) REFERENCES mawzafin.shops(id) ON DELETE CASCADE;
alter table mawzafin.shops add constraint shops_category_id_fkey FOREIGN KEY (category_id) REFERENCES mawzafin.categories(id);
alter table mawzafin.shops add constraint shops_created_by_fkey FOREIGN KEY (created_by) REFERENCES mawzafin.people(id);
alter table mawzafin.shops add constraint shops_pkey PRIMARY KEY (id);
alter table mawzafin.sign_in_log add constraint sign_in_log_pkey PRIMARY KEY (id);
alter table mawzafin.suggestions add constraint suggestions_person_id_fkey FOREIGN KEY (person_id) REFERENCES mawzafin.people(id);
alter table mawzafin.suggestions add constraint suggestions_pkey PRIMARY KEY (id);
alter table mawzafin.support_ai_config add constraint support_ai_config_pkey PRIMARY KEY (id);
alter table mawzafin.support_messages add constraint support_body_or_photo CHECK (((length(btrim(COALESCE(body, ''::text))) >= 1) OR ((photo_key IS NOT NULL) AND (length(btrim(photo_key)) > 0))));
alter table mawzafin.support_messages add constraint support_messages_person_id_fkey FOREIGN KEY (person_id) REFERENCES mawzafin.people(id) ON DELETE CASCADE;
alter table mawzafin.support_messages add constraint support_messages_pkey PRIMARY KEY (id);
alter table mawzafin.support_threads add constraint support_threads_person_id_fkey FOREIGN KEY (person_id) REFERENCES mawzafin.people(id) ON DELETE CASCADE;
alter table mawzafin.support_threads add constraint support_threads_pkey PRIMARY KEY (person_id);
alter table mawzafin.tg_outbox add constraint tg_outbox_pkey PRIMARY KEY (id);

CREATE INDEX ask_messages_req_idx ON mawzafin.ask_messages USING btree (request_id, created_at);
CREATE INDEX chat_ai_replies_person_idx ON mawzafin.chat_ai_replies USING btree (person_id, created_at DESC);
CREATE INDEX chat_dm_msgs_idx ON mawzafin.chat_dm_messages USING btree (dm_id, created_at);
CREATE UNIQUE INDEX chat_dms_pair_uni ON mawzafin.chat_dms USING btree (a, b);
CREATE INDEX code_attempts_ip_at_idx ON mawzafin.code_attempts USING btree (ip, at);
CREATE INDEX driver_requests_created_idx ON mawzafin.driver_requests USING btree (created_at DESC);
CREATE INDEX market_ads_created_idx ON mawzafin.market_ads USING btree (created_at DESC);
CREATE UNIQUE INDEX people_name_uniq ON mawzafin.people USING btree (name);
CREATE UNIQUE INDEX people_token_hash_idx ON mawzafin.people USING btree (token_hash) WHERE (token_hash IS NOT NULL);
CREATE INDEX reg_messages_person_idx ON mawzafin.reg_messages USING btree (person_id, created_at);
CREATE INDEX registrations_kind_created_idx ON mawzafin.registrations USING btree (kind, created_at DESC);
CREATE INDEX registrations_person_idx ON mawzafin.registrations USING btree (person_id);
CREATE INDEX requests_created_idx ON mawzafin.requests USING btree (created_at DESC);
CREATE INDEX shop_messages_thread_idx ON mawzafin.shop_messages USING btree (thread_id, created_at);
CREATE INDEX shop_photos_shop_idx ON mawzafin.shop_photos USING btree (shop_id, kind, "position");
CREATE INDEX sign_in_log_at_idx ON mawzafin.sign_in_log USING btree (at DESC);
CREATE INDEX support_messages_person_idx ON mawzafin.support_messages USING btree (person_id, created_at);

create policy live_signal_read on mawzafin.live_signal for select to anon, authenticated using (true);

CREATE TRIGGER push_on_ask_message AFTER INSERT ON mawzafin.ask_messages FOR EACH ROW EXECUTE FUNCTION mawzafin.push_on_ask_message();
CREATE TRIGGER chat_ai_on_message AFTER INSERT ON mawzafin.chat_messages FOR EACH ROW EXECUTE FUNCTION mawzafin.chat_ai_dispatch();
CREATE TRIGGER chat_media_guard_tg BEFORE INSERT ON mawzafin.chat_messages FOR EACH ROW EXECUTE FUNCTION mawzafin.chat_media_guard();
CREATE TRIGGER push_chat AFTER INSERT ON mawzafin.chat_messages FOR EACH ROW EXECUTE FUNCTION mawzafin.push_on_chat();
CREATE TRIGGER tap_live AFTER INSERT OR DELETE OR UPDATE ON mawzafin.chat_messages FOR EACH STATEMENT EXECUTE FUNCTION mawzafin.tap_live();
CREATE TRIGGER tap_live AFTER INSERT OR DELETE OR UPDATE ON mawzafin.complaints FOR EACH STATEMENT EXECUTE FUNCTION mawzafin.tap_live();
CREATE TRIGGER push_offer AFTER INSERT ON mawzafin.offers FOR EACH ROW EXECUTE FUNCTION mawzafin.push_on_offer();
CREATE TRIGGER tap_live AFTER INSERT OR DELETE OR UPDATE ON mawzafin.offers FOR EACH STATEMENT EXECUTE FUNCTION mawzafin.tap_live();
CREATE TRIGGER people_revoked_token BEFORE DELETE ON mawzafin.people FOR EACH ROW EXECUTE FUNCTION mawzafin.remember_revoked_token();
CREATE TRIGGER tap_live AFTER INSERT OR DELETE ON mawzafin.people FOR EACH STATEMENT EXECUTE FUNCTION mawzafin.tap_live();
CREATE TRIGGER request_reply_push_tg AFTER INSERT OR UPDATE ON mawzafin.requests FOR EACH ROW EXECUTE FUNCTION mawzafin.request_reply_push();
CREATE TRIGGER tap_live AFTER INSERT OR DELETE OR UPDATE ON mawzafin.review_helpful FOR EACH STATEMENT EXECUTE FUNCTION mawzafin.tap_live();
CREATE TRIGGER push_review AFTER INSERT ON mawzafin.reviews FOR EACH ROW EXECUTE FUNCTION mawzafin.push_on_review();
CREATE TRIGGER push_review_reply AFTER UPDATE ON mawzafin.reviews FOR EACH ROW EXECUTE FUNCTION mawzafin.push_on_review_reply();
CREATE TRIGGER reviews_stamp_reply BEFORE UPDATE ON mawzafin.reviews FOR EACH ROW EXECUTE FUNCTION mawzafin.reviews_stamp_reply();
CREATE TRIGGER tap_live AFTER INSERT OR DELETE OR UPDATE ON mawzafin.reviews FOR EACH STATEMENT EXECUTE FUNCTION mawzafin.tap_live();
CREATE TRIGGER tap_live AFTER INSERT OR DELETE OR UPDATE ON mawzafin.ride_members FOR EACH STATEMENT EXECUTE FUNCTION mawzafin.tap_live();
CREATE TRIGGER push_ride_message AFTER INSERT ON mawzafin.ride_messages FOR EACH ROW EXECUTE FUNCTION mawzafin.push_on_ride_message();
CREATE TRIGGER tap_live AFTER INSERT OR DELETE OR UPDATE ON mawzafin.ride_messages FOR EACH STATEMENT EXECUTE FUNCTION mawzafin.tap_live();
CREATE TRIGGER push_ride AFTER INSERT ON mawzafin.rides FOR EACH ROW EXECUTE FUNCTION mawzafin.push_on_ride();
CREATE TRIGGER tap_live AFTER INSERT OR DELETE OR UPDATE ON mawzafin.rides FOR EACH STATEMENT EXECUTE FUNCTION mawzafin.tap_live();
CREATE TRIGGER tap_live AFTER INSERT OR DELETE OR UPDATE ON mawzafin.settings FOR EACH STATEMENT EXECUTE FUNCTION mawzafin.tap_live();
CREATE TRIGGER push_ask AFTER INSERT ON mawzafin.shop_messages FOR EACH ROW EXECUTE FUNCTION mawzafin.push_on_ask();
CREATE TRIGGER tap_live AFTER INSERT OR DELETE OR UPDATE ON mawzafin.shop_photos FOR EACH STATEMENT EXECUTE FUNCTION mawzafin.tap_live();
CREATE TRIGGER tap_live AFTER INSERT OR DELETE OR UPDATE ON mawzafin.shops FOR EACH STATEMENT EXECUTE FUNCTION mawzafin.tap_live();
CREATE TRIGGER tap_live AFTER INSERT OR DELETE OR UPDATE ON mawzafin.suggestions FOR EACH STATEMENT EXECUTE FUNCTION mawzafin.tap_live();
CREATE TRIGGER support_ai_on_message AFTER INSERT ON mawzafin.support_messages FOR EACH ROW EXECUTE FUNCTION mawzafin.support_ai_dispatch();
CREATE TRIGGER support_bot_caption_tg AFTER INSERT ON mawzafin.support_messages FOR EACH ROW EXECUTE FUNCTION mawzafin.support_bot_caption();
CREATE TRIGGER support_notify_on_message AFTER INSERT ON mawzafin.support_messages FOR EACH ROW EXECUTE FUNCTION mawzafin.support_notify_owner();

grant SELECT on mawzafin.daily_prices to anon;
grant SELECT on mawzafin.daily_prices to authenticated;
grant DELETE, INSERT, SELECT, UPDATE on mawzafin.daily_prices to service_role;
grant SELECT on mawzafin.live_signal to anon;
grant SELECT on mawzafin.live_signal to authenticated;
grant SELECT on mawzafin.market_ads to service_role;
grant SELECT on mawzafin.offers to service_role;
grant SELECT on mawzafin.people to service_role;
grant SELECT on mawzafin.registrations to service_role;
grant SELECT on mawzafin.shops to service_role;
grant INSERT, SELECT, UPDATE on mawzafin.support_messages to service_role;
grant INSERT, SELECT, UPDATE on mawzafin.support_threads to service_role;

grant execute on function mawzafin._dm_find(p_a uuid, p_b uuid) to anon, authenticated, service_role;
grant execute on function mawzafin._dm_make(p_a uuid, p_b uuid) to anon, authenticated, service_role;
grant execute on function mawzafin._dm_payload(p_pid uuid, p_dm text) to anon, authenticated, service_role;
grant execute on function mawzafin._dm_peer_label(p_pid uuid, p_peer uuid) to anon, authenticated, service_role;
grant execute on function mawzafin._is_owner(p_pid uuid) to anon, authenticated, service_role;
grant execute on function mawzafin._pid(p_token text) to anon, authenticated, service_role;
grant execute on function mawzafin.ad_read() to anon, authenticated, service_role;
grant execute on function mawzafin.ad_set(p_token text, p_title text, p_subtitle text, p_media_kind text, p_media text) to anon, authenticated, service_role;
grant execute on function mawzafin.all_suggestions(p_code text) to anon, authenticated, service_role;
grant execute on function mawzafin.app_state(p_token text) to anon, authenticated, service_role;
grant execute on function mawzafin.app_state_impl(p_token text) to anon, authenticated, service_role;
grant execute on function mawzafin.ask_all(p_token text) to anon, authenticated, service_role;
grant execute on function mawzafin.ask_delete(p_token text, p_message_id text) to anon, authenticated, service_role;
grant execute on function mawzafin.ask_inbox(p_token text) to anon, authenticated, service_role;
grant execute on function mawzafin.ask_send(p_token text, p_thread_id text, p_body text) to anon, authenticated, service_role;
grant execute on function mawzafin.ask_send_photo(p_token text, p_thread_id text, p_photo text) to anon, authenticated, service_role;
grant execute on function mawzafin.ask_start(p_token text, p_shop_id text) to anon, authenticated, service_role;
grant execute on function mawzafin.ask_thread(p_token text, p_thread_id text) to anon, authenticated, service_role;
grant execute on function mawzafin.broker_public() to anon, authenticated, service_role;
grant execute on function mawzafin.chat_ai_dispatch() to anon, authenticated, service_role;
grant execute on function mawzafin.chat_ai_done(p_secret text, p_message_id text, p_person_id uuid, p_outcome text, p_reason text, p_reply_id text) to anon, authenticated, service_role;
grant execute on function mawzafin.chat_ai_msg(p_secret text, p_message_id text) to anon, authenticated, service_role;
grant execute on function mawzafin.chat_ai_owner_alert(p_secret text, p_person_id uuid, p_body text) to anon, authenticated, service_role;
grant execute on function mawzafin.chat_ai_recent(p_secret text, p_person_id uuid) to anon, authenticated, service_role;
grant execute on function mawzafin.chat_ai_retry() to anon, authenticated, service_role;
grant execute on function mawzafin.chat_ai_say(p_secret text, p_body text) to anon, authenticated, service_role;
grant execute on function mawzafin.chat_ai_secret_ok(p_secret text) to anon, authenticated, service_role;
grant execute on function mawzafin.chat_ai_shops(p_secret text) to anon, authenticated, service_role;
grant execute on function mawzafin.chat_delete(p_token text, p_message_id text) to anon, authenticated, service_role;
grant execute on function mawzafin.chat_mark_read(p_token text) to anon, authenticated, service_role;
grant execute on function mawzafin.chat_media_guard() to anon, authenticated, service_role;
grant execute on function mawzafin.chat_media_send(p_token text, p_path text) to anon, authenticated, service_role;
grant execute on function mawzafin.chat_presence(p_token text, p_scope text) to anon, authenticated, service_role;
grant execute on function mawzafin.chat_typing_set(p_token text, p_scope text) to anon, authenticated, service_role;
grant execute on function mawzafin.daily_prices() to anon, authenticated, service_role;
grant execute on function mawzafin.dm_delete(p_token text, p_message_id text) to anon, authenticated, service_role;
grant execute on function mawzafin.dm_list(p_token text) to anon, authenticated, service_role;
grant execute on function mawzafin.dm_open(p_token text, p_message_id text) to anon, authenticated, service_role;
grant execute on function mawzafin.dm_open_person(p_token text, p_person uuid) to anon, authenticated, service_role;
grant execute on function mawzafin.dm_send(p_token text, p_dm text, p_body text) to anon, authenticated, service_role;
grant execute on function mawzafin.dm_thread(p_token text, p_dm text) to anon, authenticated, service_role;
grant execute on function mawzafin.driver_ask(p_token text, p_registration_id text, p_body text) to anon, authenticated, service_role;
grant execute on function mawzafin.driver_ask_badge(p_token text) to anon, authenticated, service_role;
grant execute on function mawzafin.driver_ask_delete(p_token text, p_message_id text) to anon, authenticated, service_role;
grant execute on function mawzafin.driver_ask_mine(p_token text) to anon, authenticated, service_role;
grant execute on function mawzafin.driver_ask_send(p_token text, p_request_id text, p_body text) to anon, authenticated, service_role;
grant execute on function mawzafin.driver_ask_thread(p_token text, p_request_id text) to anon, authenticated, service_role;
grant execute on function mawzafin.driver_ask_unseen_map(p_token text) to anon, authenticated, service_role;
grant execute on function mawzafin.driver_inbox(p_token text) to anon, authenticated, service_role;
grant execute on function mawzafin.driver_inbox_seen(p_token text) to anon, authenticated, service_role;
grant execute on function mawzafin.driver_public() to anon, authenticated, service_role;
grant execute on function mawzafin.driver_set(p_token text, p_on boolean, p_vehicle text) to anon, authenticated, service_role;
grant execute on function mawzafin.driver_state(p_token text) to anon, authenticated, service_role;
grant execute on function mawzafin.log_sign_in(p_name text, p_hash text, p_outcome text) to anon, authenticated, service_role;
grant execute on function mawzafin.market_add(p_token text, p_title text, p_price text, p_category text, p_area text, p_body text, p_phone text, p_photo text) to anon, authenticated, service_role;
grant execute on function mawzafin.market_add(p_token text, p_title text, p_price text, p_category text, p_area text, p_body text, p_photo text) to anon, authenticated, service_role;
grant execute on function mawzafin.market_ask(p_token text, p_ad text, p_body text) to anon, authenticated, service_role;
grant execute on function mawzafin.market_list(p_token text, p_search text, p_area text, p_category text) to anon, authenticated, service_role;
grant execute on function mawzafin.market_mine(p_token text) to anon, authenticated, service_role;
grant execute on function mawzafin.market_remove(p_token text, p_id text) to anon, authenticated, service_role;
grant execute on function mawzafin.market_update(p_token text, p_id text, p_title text, p_price text, p_category text, p_area text, p_body text, p_phone text, p_photo text, p_status text) to anon, authenticated, service_role;
grant execute on function mawzafin.market_update(p_token text, p_id text, p_title text, p_price text, p_category text, p_area text, p_body text, p_photo text, p_status text) to anon, authenticated, service_role;
grant execute on function mawzafin.my_phone(p_token text) to anon, authenticated, service_role;
grant execute on function mawzafin.notifications(p_token text) to anon, authenticated, service_role;
grant execute on function mawzafin.notifications_seen(p_token text) to anon, authenticated, service_role;
grant execute on function mawzafin.online_people(p_token text) to anon, authenticated, service_role;
grant execute on function mawzafin.owner_chat_names(p_token text) to anon, authenticated, service_role;
grant execute on function mawzafin.owner_inbox(p_token text) to anon, authenticated, service_role;
grant execute on function mawzafin.owner_person(p_token text, p_person uuid) to anon, authenticated, service_role;
grant execute on function mawzafin.owner_reg_chats(p_token text) to anon, authenticated, service_role;
grant execute on function mawzafin.owner_reg_send(p_token text, p_person uuid, p_body text) to anon, authenticated, service_role;
grant execute on function mawzafin.owner_reg_thread(p_token text, p_person uuid) to anon, authenticated, service_role;
grant execute on function mawzafin.owner_reply(p_token text, p_kind text, p_id text, p_body text) to anon, authenticated, service_role;
grant execute on function mawzafin.owner_support_photo(p_token text, p_person uuid, p_path text) to anon, authenticated, service_role;
grant execute on function mawzafin.owner_support_reply(p_token text, p_person text, p_body text) to anon, authenticated, service_role;
grant execute on function mawzafin.owner_support_thread(p_token text, p_person uuid) to anon, authenticated, service_role;
grant execute on function mawzafin.owner_support_threads(p_token text) to anon, authenticated, service_role;
grant execute on function mawzafin.owner_thread(p_token text, p_kind text, p_id text) to anon, authenticated, service_role;
grant execute on function mawzafin.owner_threads(p_token text) to anon, authenticated, service_role;
grant execute on function mawzafin.people_audit(p_code text) to anon, authenticated, service_role;
grant execute on function mawzafin.person_phone_set(p_token text, p_phone text) to anon, authenticated, service_role;
grant execute on function mawzafin.phone_norm(p text) to anon, authenticated, service_role;
grant execute on function mawzafin.prices_put(p_code text, p_rows jsonb) to anon, authenticated, service_role;
grant execute on function mawzafin.profile_photo(p_token text) to anon, authenticated, service_role;
grant execute on function mawzafin.profile_photo_clear(p_token text) to anon, authenticated, service_role;
grant execute on function mawzafin.profile_photo_set(p_token text, p_path text) to anon, authenticated, service_role;
grant execute on function mawzafin.push_debug(p_key text) to anon, authenticated, service_role;
grant execute on function mawzafin.push_note(p_token text, p_note text) to anon, authenticated, service_role;
grant execute on function mawzafin.push_on_ask() to anon, authenticated, service_role;
grant execute on function mawzafin.push_on_ask_message() to anon, authenticated, service_role;
grant execute on function mawzafin.push_on_chat() to anon, authenticated, service_role;
grant execute on function mawzafin.push_on_offer() to anon, authenticated, service_role;
grant execute on function mawzafin.push_on_review() to anon, authenticated, service_role;
grant execute on function mawzafin.push_on_review_reply() to anon, authenticated, service_role;
grant execute on function mawzafin.push_on_ride() to anon, authenticated, service_role;
grant execute on function mawzafin.push_on_ride_message() to anon, authenticated, service_role;
grant execute on function mawzafin.push_register(p_token text, p_fcm text) to anon, authenticated, service_role;
grant execute on function mawzafin.push_send(p_tokens text[], p_title text, p_body text, p_route text) to anon, authenticated, service_role;
grant execute on function mawzafin.push_targets(p_kind text, p_ref text) to anon, authenticated, service_role;
grant execute on function mawzafin.push_test(p_key text, p_person uuid) to anon, authenticated, service_role;
grant execute on function mawzafin.reg_add(p_token text, p_kind text, p_name text, p_phone text, p_data jsonb) to anon, authenticated, service_role;
grant execute on function mawzafin.reg_ask(p_token text, p_registration_id text, p_body text) to anon, authenticated, service_role;
grant execute on function mawzafin.reg_available(p_token text, p_available boolean) to anon, authenticated, service_role;
grant execute on function mawzafin.reg_chat_badge(p_token text) to anon, authenticated, service_role;
grant execute on function mawzafin.reg_chat_send(p_token text, p_body text) to anon, authenticated, service_role;
grant execute on function mawzafin.reg_chat_thread(p_token text) to anon, authenticated, service_role;
grant execute on function mawzafin.reg_delete(p_token text, p_message_id text) to anon, authenticated, service_role;
grant execute on function mawzafin.reg_list(p_token text, p_kind text) to anon, authenticated, service_role;
grant execute on function mawzafin.reg_mine(p_token text) to anon, authenticated, service_role;
grant execute on function mawzafin.reg_public() to anon, authenticated, service_role;
grant execute on function mawzafin.reg_update(p_token text, p_id text, p_name text, p_phone text) to anon, authenticated, service_role;
grant execute on function mawzafin.registered_people(p_token text) to anon, authenticated, service_role;
grant execute on function mawzafin.remember_revoked_token() to anon, authenticated, service_role;
grant execute on function mawzafin.request_add(p_token text, p_body text) to anon, authenticated, service_role;
grant execute on function mawzafin.request_ip() to anon, authenticated, service_role;
grant execute on function mawzafin.request_mine(p_token text) to anon, authenticated, service_role;
grant execute on function mawzafin.request_reply(p_code text, p_id text, p_reply text, p_state text) to anon, authenticated, service_role;
grant execute on function mawzafin.request_reply_push() to anon, authenticated, service_role;
grant execute on function mawzafin.requests_relay(p_code text) to anon, authenticated, service_role;
grant execute on function mawzafin.reviews_stamp_reply() to anon, authenticated, service_role;
grant execute on function mawzafin.ride_cancel(p_token text, p_ride_id text) to anon, authenticated, service_role;
grant execute on function mawzafin.ride_delete(p_token text, p_message_id text) to anon, authenticated, service_role;
grant execute on function mawzafin.ride_done(p_token text, p_ride_id text) to anon, authenticated, service_role;
grant execute on function mawzafin.ride_fare(p_token text, p_ride_id text, p_fare integer) to anon, authenticated, service_role;
grant execute on function mawzafin.ride_live(p_ride_id text) to anon, authenticated, service_role;
grant execute on function mawzafin.ride_take(p_token text, p_ride_id text) to anon, authenticated, service_role;
grant execute on function mawzafin.ride_vehicle(p_kind text) to anon, authenticated, service_role;
grant execute on function mawzafin.ride_window() to anon, authenticated, service_role;
grant execute on function mawzafin.rides_expire() to anon, authenticated, service_role;
grant execute on function mawzafin.rides_open(p_token text) to anon, authenticated, service_role;
grant execute on function mawzafin.set_shop_place(p_token text, p_shop_id text, p_lat double precision, p_lon double precision) to anon, authenticated, service_role;
grant execute on function mawzafin.shop_photo_add(p_token text, p_shop_id text, p_kind text, p_path text, p_thumb_path text, p_width integer, p_height integer, p_bytes integer) to anon, authenticated, service_role;
grant execute on function mawzafin.shop_photo_remove(p_token text, p_photo_id text) to anon, authenticated, service_role;
grant execute on function mawzafin.shop_photos() to anon, authenticated, service_role;
grant execute on function mawzafin.shop_places() to anon, authenticated, service_role;
grant execute on function mawzafin.sign_in(p_token text, p_name text, p_create boolean, p_client text) to anon, authenticated, service_role;
grant execute on function mawzafin.sign_in_v2(p_token text, p_name text, p_create boolean, p_client text, p_phone text) to anon, authenticated, service_role;
grant execute on function mawzafin.support_ai_dispatch() to anon, authenticated, service_role;
grant execute on function mawzafin.support_bot_caption() to anon, authenticated, service_role;
grant execute on function mawzafin.support_delete(p_token text, p_message_id text) to anon, authenticated, service_role;
grant execute on function mawzafin.support_inbox(p_code text) to anon, authenticated, service_role;
grant execute on function mawzafin.support_notify_owner() to anon, authenticated, service_role;
grant execute on function mawzafin.support_reply(p_code text, p_person uuid, p_body text) to anon, authenticated, service_role;
grant execute on function mawzafin.support_say(p_code text, p_body text) to anon, authenticated, service_role;
grant execute on function mawzafin.support_seen(p_code text, p_person uuid) to anon, authenticated, service_role;
grant execute on function mawzafin.support_send(p_token text, p_body text) to anon, authenticated, service_role;
grant execute on function mawzafin.support_send_photo(p_token text, p_path text) to anon, authenticated, service_role;
grant execute on function mawzafin.support_thread(p_token text) to anon, authenticated, service_role;
grant execute on function mawzafin.tap_live() to anon, authenticated, service_role;
grant execute on function mawzafin.tg_config() to anon, authenticated, service_role;
grant execute on function mawzafin.tg_flush(p_limit integer) to anon, authenticated, service_role;
grant execute on function mawzafin.tg_log(p_token text, p_kind text, p_section text, p_title text, p_details text, p_price text, p_poster text) to anon, authenticated, service_role;
grant execute on function mawzafin.write_rows(p_token text, p_table text, p_rows jsonb, p_mode text) to anon, authenticated, service_role;


-- ============ FUNCTIONS ============

CREATE OR REPLACE FUNCTION mawzafin._dm_find(p_a uuid, p_b uuid)
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
  select d.id from mawzafin.chat_dms d
  where p_a is not null and p_b is not null and d.a = least(p_a, p_b) and d.b = greatest(p_a, p_b)
$function$
;

CREATE OR REPLACE FUNCTION mawzafin._dm_make(p_a uuid, p_b uuid)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare v_id text;
begin
  if p_a is null or p_b is null or p_a = p_b then return null; end if;
  if not exists (select 1 from mawzafin.people p where p.id = p_b and p.token_hash is not null) then return null; end if;
  insert into mawzafin.chat_dms (id, a, b)
  values ('dm-' || replace(gen_random_uuid()::text, '-', ''), least(p_a, p_b), greatest(p_a, p_b))
  on conflict (a, b) do update set last_at = mawzafin.chat_dms.last_at
  returning id into v_id;
  return v_id;
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin._dm_payload(p_pid uuid, p_dm text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare d mawzafin.chat_dms; v_peer uuid; v_mine_a boolean;
begin
  select * into d from mawzafin.chat_dms where id = p_dm;
  if d.id is null then raise exception 'NOT_FOUND'; end if;
  if p_pid is distinct from d.a and p_pid is distinct from d.b then raise exception 'NO_ACCESS'; end if;
  v_mine_a := (p_pid = d.a);
  v_peer := case when v_mine_a then d.b else d.a end;
  if v_mine_a then update mawzafin.chat_dm_messages set seen_by_a = true where dm_id = d.id and from_person = v_peer and not seen_by_a;
  else update mawzafin.chat_dm_messages set seen_by_b = true where dm_id = d.id and from_person = v_peer and not seen_by_b; end if;
  return jsonb_build_object('ok', true, 'dm', jsonb_build_object('id', d.id, 'peer', mawzafin._dm_peer_label(p_pid, v_peer), 'peer_online', coalesce((select p.last_seen >= now() - interval '15 minutes' from mawzafin.people p where p.id = v_peer), false)), 'messages', coalesce((
    select jsonb_agg(jsonb_build_object('id', m.id, 'body', m.body, 'at', m.created_at, 'mine', m.from_person = p_pid, 'seen', case when m.from_person = p_pid then (case when v_mine_a then m.seen_by_b else m.seen_by_a end) else true end) order by m.created_at)
    from mawzafin.chat_dm_messages m where m.dm_id = d.id and m.deleted_at is null), '[]'::jsonb));
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin._dm_peer_label(p_pid uuid, p_peer uuid)
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
  select case when mawzafin._is_owner(p_pid) then (select p.name from mawzafin.people p where p.id = p_peer) else null end;
$function$
;

CREATE OR REPLACE FUNCTION mawzafin._is_owner(p_pid uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
  select coalesce((select o.is_owner from mawzafin.people o where o.id = p_pid), false);
$function$
;

CREATE OR REPLACE FUNCTION mawzafin._pid(p_token text)
 RETURNS uuid
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'mawzafin', 'extensions'
AS $function$
declare v uuid;
begin
  if p_token is null or length(p_token) < 32 then return null; end if;
  select id into v from mawzafin.people where token_hash = encode(digest(p_token, 'sha256'), 'hex');
  return v;
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.ad_read()
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
    select coalesce(
        (select jsonb_build_object('title', a.title, 'subtitle', a.subtitle, 'media_kind', a.media_kind, 'media', a.media_url)
           from mawzafin.ad_slot a where a.id = 1),
        '{"title":"ضع إعلانك هنا","subtitle":"","media_kind":"none","media":null}'::jsonb
    );
$function$
;

CREATE OR REPLACE FUNCTION mawzafin.ad_set(p_token text, p_title text, p_subtitle text, p_media_kind text, p_media text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare pid uuid; v_owner boolean; v_kind text;
begin
    pid := mawzafin._pid(p_token);
    if pid is null then raise exception 'NO_SESSION'; end if;
    select is_owner into v_owner from mawzafin.people where id = pid;
    if v_owner is not true then raise exception 'NOT_OWNER'; end if;
    v_kind := case when p_media_kind in ('image','video') and nullif(btrim(p_media),'') is not null then p_media_kind else 'none' end;
    insert into mawzafin.ad_slot (id, title, subtitle, media_kind, media_url, updated_at)
    values (1, coalesce(nullif(btrim(p_title), ''), 'ضع إعلانك هنا'), coalesce(btrim(p_subtitle), ''), v_kind,
            case when v_kind = 'none' then null else btrim(p_media) end, now())
    on conflict (id) do update
        set title = excluded.title, subtitle = excluded.subtitle, media_kind = excluded.media_kind,
            media_url = excluded.media_url, updated_at = now();
    return mawzafin.ad_read();
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.all_suggestions(p_code text)
 RETURNS TABLE(id text, author text, body text, likes integer, created_at timestamp with time zone)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin', 'extensions'
AS $function$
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
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.app_state(p_token text)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
  select case
    when (r -> 'stats' ->> 'registered') is null then r
    else jsonb_set(r, '{stats,registered}',
      to_jsonb(greatest(0, (r -> 'stats' ->> 'registered')::int
        - (select count(*)::int from mawzafin.people p where p.name = 'مساعد الموظفين' and p.token_hash is null))))
  end
  from mawzafin.app_state_impl(p_token) as r;
$function$
;

CREATE OR REPLACE FUNCTION mawzafin.app_state_impl(p_token text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare pid uuid; v_owner boolean;
begin
  pid := mawzafin._pid(p_token); /* heartbeat */ if pid is not null then update mawzafin.people set last_seen = now() where id = pid; end if;
  v_owner := coalesce((select o.is_owner from mawzafin.people o where o.id = pid), false);
  return jsonb_build_object(
    'is_owner', v_owner,
    'stats', (select jsonb_build_object('registered', case when v_owner then count(*) else null end, 'active_now', count(*) filter (where last_seen > now() - interval '15 minutes')) from mawzafin.people),
    'categories', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'label', c.label, 'color', c.color, 'icon', c.icon, 'sort', c.sort) order by c.sort), '[]'::jsonb) from mawzafin.categories c),
    'shops', (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'name', s.name, 'category_id', s.category_id, 'photo_key', s.photo_key, 'open', s.open, 'status_label', s.status_label, 'hours', s.hours, 'closes_at', s.closes_at, 'quote', s.quote, 'quote_by', s.quote_by, 'address', s.address, 'phone', s.phone, 'about', s.about, 'verified', s.verified, 'breakdown', s.breakdown, 'created_at', s.updated_at, 'mine', (s.created_by is not null and s.created_by = pid)) order by s.updated_at desc), '[]'::jsonb) from mawzafin.shops s),
    'offers', (select coalesce(jsonb_agg(jsonb_build_object('id', o.id, 'shop_id', o.shop_id, 'kind', o.kind, 'title', o.title, 'terms', o.terms, 'active', o.active)), '[]'::jsonb) from mawzafin.offers o),
    'follows', (select coalesce(jsonb_agg(f.shop_id), '[]'::jsonb) from mawzafin.follows f where f.person_id = pid),
    'reviews', (select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'shop_id', r.shop_id, 'author', case when v_owner then r.author else 'مجهول الهوية' end, 'masked', (not v_owner), 'stars', r.stars, 'body', r.body, 'reply', r.reply, 'helpful', (select count(*) from mawzafin.review_helpful h where h.review_id = r.id), 'helpful_mine', (select exists(select 1 from mawzafin.review_helpful h where h.review_id = r.id and h.person_id = pid)), 'created_at', r.created_at, 'mine', (r.person_id is not null and r.person_id = pid)) order by r.created_at desc), '[]'::jsonb) from mawzafin.reviews r),
    'complaints', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'target', c.target, 'reason', c.reason, 'body', c.body, 'author', case when v_owner then c.author else 'مجهول الهوية' end, 'status', c.status, 'reply', c.reply, 'replied_at', c.replied_at, 'created_at', c.created_at, 'mine', (c.person_id is not null and c.person_id = pid)) order by c.created_at desc), '[]'::jsonb) from mawzafin.complaints c),
    'my_suggestions', (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'body', s.body, 'created_at', s.created_at, 'reply', s.reply, 'replied_at', s.replied_at) order by s.created_at desc), '[]'::jsonb) from mawzafin.suggestions s where s.person_id = pid),
    'chat', (select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'author', case when m.is_support then 'الدعم' when m.person_id = pid then 'أنت' else 'مجهول الهوية' end, 'body', m.body, 'photo_key', m.photo_key, 'lat', m.lat, 'lon', m.lon, 'created_at', m.created_at, 'support', coalesce(m.is_support, false), 'mine', (m.person_id is not null and m.person_id = pid)) order by m.created_at), '[]'::jsonb) from mawzafin.chat_messages m),
    'rides', (select coalesce(jsonb_agg(jsonb_build_object('id', d.id, 'kind', d.kind, 'from_place', d.from_place, 'to_place', d.to_place, 'status', d.status, 'created_at', d.created_at, 'taken_at', d.taken_at, 'fare', d.fare, 'mine', (d.created_by is not null and d.created_by = pid), 'driver_mine', (d.driver_id is not null and d.driver_id = pid), 'members', (select count(*) from mawzafin.ride_members rm2 where rm2.ride_id = d.id)) order by d.created_at desc), '[]'::jsonb) from mawzafin.rides d where mawzafin.ride_live(d.id)),
    'ride_members', (select coalesce(jsonb_agg(jsonb_build_object('ride_id', rm.ride_id, 'mine', (rm.person_id = pid))), '[]'::jsonb) from mawzafin.ride_members rm where mawzafin.ride_live(rm.ride_id)),
    'ride_messages', (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'ride_id', x.ride_id, 'author', case when x.person_id = pid then 'أنت' else 'مجهول الهوية' end, 'body', x.body, 'lat', x.lat, 'lon', x.lon, 'created_at', x.created_at, 'mine', (x.person_id is not null and x.person_id = pid)) order by x.created_at), '[]'::jsonb) from mawzafin.ride_messages x where mawzafin.ride_live(x.ride_id))
  );
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.ask_all(p_token text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare pid uuid; v_admin boolean;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  v_admin := coalesce((select o.is_owner from mawzafin.people o where o.id = pid), false);
  if not v_admin then raise exception 'NOT_OWNER'; end if;
  return jsonb_build_object('threads', coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', t.id, 'shop', s.name, 'shop_id', s.id, 'category', s.category_id,
      'person', coalesce(nullif(btrim(p.name), ''), 'مجهول'),
      'at', coalesce(lastm.at, t.last_at),
      'last', coalesce(lastm.body, ''),
      'unread', coalesce(unread.n, 0)
    ) order by coalesce(lastm.at, t.last_at) desc)
    from mawzafin.shop_threads t
    join mawzafin.shops s on s.id = t.shop_id
    left join mawzafin.people p on p.id = t.customer_id
    left join lateral (
      select m.body, m.created_at as at from mawzafin.shop_messages m
      where m.thread_id = t.id and m.deleted_at is null order by m.created_at desc limit 1
    ) lastm on true
    left join lateral (
      select count(*) as n from mawzafin.shop_messages m
      where m.thread_id = t.id and not m.from_owner and m.deleted_at is null
    ) unread on true), '[]'::jsonb));
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.ask_delete(p_token text, p_message_id text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare pid uuid; v_owner boolean; v_from uuid;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  v_owner := coalesce((select o.is_owner from mawzafin.people o where o.id = pid), false);
  select m.from_person into v_from from mawzafin.shop_messages m where m.id = p_message_id;
  if v_from is null then raise exception 'NOT_FOUND'; end if;
  if not v_owner and v_from <> pid then raise exception 'NOT_YOURS'; end if;
  update mawzafin.shop_messages set deleted_at = now(), deleted_by = pid where id = p_message_id and deleted_at is null;
  if not found then raise exception 'NOT_FOUND'; end if;
  return jsonb_build_object('ok', true, 'id', p_message_id);
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.ask_inbox(p_token text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare pid uuid;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  return jsonb_build_object(
    'mine', coalesce((
      select jsonb_agg(jsonb_build_object('id', t.id, 'shop', s.name, 'shop_id', s.id,
               'last', (select left(m.body, 90) from mawzafin.shop_messages m where m.thread_id = t.id order by m.created_at desc limit 1),
               'at', t.last_at,
               'unread', (select count(*) from mawzafin.shop_messages m where m.thread_id = t.id and m.from_owner and not m.seen_by_customer))
             order by t.last_at desc)
        from mawzafin.shop_threads t join mawzafin.shops s on s.id = t.shop_id
       where t.customer_id = pid), '[]'::jsonb),
    'shop', coalesce((
      select jsonb_agg(jsonb_build_object('id', t.id, 'shop', s.name, 'shop_id', s.id,
               'person', 'جار',
               'last', (select left(m.body, 90) from mawzafin.shop_messages m where m.thread_id = t.id order by m.created_at desc limit 1),
               'at', t.last_at,
               'unread', (select count(*) from mawzafin.shop_messages m where m.thread_id = t.id and not m.from_owner and not m.seen_by_owner))
             order by t.last_at desc)
        from mawzafin.shop_threads t
        join mawzafin.shops s on s.id = t.shop_id
       where s.created_by = pid), '[]'::jsonb));
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.ask_send(p_token text, p_thread_id text, p_body text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare pid uuid; v_body text; v_id text; v_owner boolean; v_row mawzafin.shop_threads;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  select * into v_row from mawzafin.shop_threads t where t.id = p_thread_id;
  if not found then raise exception 'NO_THREAD'; end if;
  select coalesce(s.created_by = pid, false) into v_owner from mawzafin.shops s where s.id = v_row.shop_id;
  if v_row.customer_id <> pid and not v_owner then raise exception 'NOT_YOURS'; end if;
  v_body := btrim(coalesce(p_body, ''));
  if length(v_body) < 1 then raise exception 'EMPTY'; end if;
  v_id := 'askm-' || substr(md5(random()::text), 1, 10);
  insert into mawzafin.shop_messages (id, thread_id, from_person, from_owner, body, seen_by_customer, seen_by_owner)
    values (v_id, p_thread_id, pid, v_owner, left(v_body, 1000), not v_owner, v_owner);
  update mawzafin.shop_threads set last_at = now() where id = p_thread_id;
  return jsonb_build_object('ok', true, 'id', v_id);
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.ask_send_photo(p_token text, p_thread_id text, p_photo text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare pid uuid; v_id text; v_owner boolean; v_row mawzafin.shop_threads; v_photo text;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  select * into v_row from mawzafin.shop_threads t where t.id = p_thread_id;
  if not found then raise exception 'NO_THREAD'; end if;
  select coalesce(s.created_by = pid, false) into v_owner from mawzafin.shops s where s.id = v_row.shop_id;
  if v_row.customer_id <> pid and not v_owner then raise exception 'NOT_YOURS'; end if;
  v_photo := btrim(coalesce(p_photo, ''));
  if length(v_photo) < 8 or position('..' in v_photo) > 0 or left(v_photo, 4) <> 'ask/' then raise exception 'BAD_PHOTO'; end if;
  v_id := 'askm-' || substr(md5(random()::text), 1, 10);
  insert into mawzafin.shop_messages (id, thread_id, from_person, from_owner, body, photo, seen_by_customer, seen_by_owner)
  values (v_id, p_thread_id, pid, v_owner, '📷 صورة', v_photo, not v_owner, v_owner);
  update mawzafin.shop_threads set last_at = now() where id = p_thread_id;
  return jsonb_build_object('ok', true, 'id', v_id);
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.ask_start(p_token text, p_shop_id text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare pid uuid; v_owner uuid; v_id text;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  select created_by into v_owner from mawzafin.shops where id = p_shop_id;
  if not found then raise exception 'NO_SHOP'; end if;
  if v_owner = pid then raise exception 'OWN_SHOP'; end if;
  select id into v_id from mawzafin.shop_threads where shop_id = p_shop_id and customer_id = pid;
  if v_id is null then
    v_id := 'ask-' || substr(md5(random()::text), 1, 10);
    insert into mawzafin.shop_threads (id, shop_id, customer_id) values (v_id, p_shop_id, pid);
  end if;
  return jsonb_build_object('ok', true, 'thread', v_id);
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.ask_thread(p_token text, p_thread_id text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare pid uuid; v_row mawzafin.shop_threads; v_owner boolean; v_admin boolean;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  select * into v_row from mawzafin.shop_threads t where t.id = p_thread_id;
  if not found then raise exception 'NO_THREAD'; end if;
  select coalesce(s.created_by = pid, false) into v_owner from mawzafin.shops s where s.id = v_row.shop_id;
  v_admin := coalesce((select o.is_owner from mawzafin.people o where o.id = pid), false);
  if v_row.customer_id <> pid and not v_owner and not v_admin then raise exception 'NOT_YOURS'; end if;
  if v_owner then update mawzafin.shop_messages set seen_by_owner = true where thread_id = p_thread_id and not from_owner and deleted_at is null;
  elsif v_row.customer_id = pid then update mawzafin.shop_messages set seen_by_customer = true where thread_id = p_thread_id and from_owner and deleted_at is null; end if;
  return jsonb_build_object('ok', true, 'owner', v_owner, 'admin', v_admin, 'shop', v_row.shop_id, 'messages', coalesce((
    select jsonb_agg(jsonb_build_object('id', m.id, 'mine', m.from_person = pid, 'owner', m.from_owner, 'body', m.body, 'photo', m.photo, 'at', m.created_at) order by m.created_at)
    from mawzafin.shop_messages m where m.thread_id = p_thread_id and m.deleted_at is null), '[]'::jsonb));
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.broker_public()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
begin
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', r.id,
      'name', r.name,
      'kind', coalesce(r.data->>'kind', ''),
      'space', coalesce(r.data->>'space', ''),
      'rooms', coalesce(r.data->>'rooms', ''),
      'floor', coalesce(r.data->>'floor', ''),
      'finish', coalesce(r.data->>'finish', ''),
      'zone', coalesce(r.data->>'zone', ''),
      'price', coalesce(r.data->>'price', ''),
      'note', coalesce(r.data->>'note', '')
    ) order by r.created_at desc)
    from mawzafin.registrations r where r.kind = 'sell'
  ), '[]'::jsonb);
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.chat_ai_dispatch()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare v_url text; v_secret text;
begin
  if coalesce(new.is_support, false) then return new; end if;
  if exists (select 1 from mawzafin.people p where p.id = new.person_id and p.name = 'مساعد الموظفين' and p.token_hash is null) then return new; end if;
  if length(coalesce(new.body, '')) < 2 then return new; end if;
  select url, secret into v_url, v_secret from mawzafin.chat_ai_config where id = 1;
  if coalesce(v_url, '') = '' then return new; end if;
  perform net.http_post(
    url := v_url,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-chat-secret', coalesce(v_secret, ''), 'Authorization', 'Bearer YOUR-PUBLISHABLE-KEY'),
    body := jsonb_build_object('message_id', new.id),
    timeout_milliseconds := 15000
  );
  insert into mawzafin.chat_ai_attempts (message_id, attempts, last_at) values (new.id, 1, now())
  on conflict (message_id) do update set attempts = mawzafin.chat_ai_attempts.attempts + 1, last_at = now();
  return new;
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.chat_ai_done(p_secret text, p_message_id text, p_person_id uuid, p_outcome text, p_reason text, p_reply_id text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
begin
  if not mawzafin.chat_ai_secret_ok(p_secret) then raise exception 'NO_SECRET'; end if;
  insert into mawzafin.chat_ai_replies (message_id, person_id, outcome, reason, reply_id)
  values (p_message_id, p_person_id, p_outcome, p_reason, p_reply_id)
  on conflict (message_id) do nothing;
  return jsonb_build_object('ok', true);
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.chat_ai_msg(p_secret text, p_message_id text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare m mawzafin.chat_messages; v_done boolean; v_owner boolean;
begin
  if not mawzafin.chat_ai_secret_ok(p_secret) then raise exception 'NO_SECRET'; end if;
  select * into m from mawzafin.chat_messages where id = p_message_id;
  select exists(select 1 from mawzafin.chat_ai_replies r where r.message_id = p_message_id) into v_done;
  if m.id is null then return jsonb_build_object('found', false, 'done', v_done); end if;
  select coalesce(p.is_owner, false) into v_owner from mawzafin.people p where p.id = m.person_id;
  return jsonb_build_object('found', true, 'done', v_done, 'id', m.id, 'person_id', m.person_id,
    'body', m.body, 'is_support', coalesce(m.is_support, false), 'deleted_at', m.deleted_at,
    'is_owner', coalesce(v_owner, false));
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.chat_ai_owner_alert(p_secret text, p_person_id uuid, p_body text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare v_name text; v_tokens text[];
begin
  if not mawzafin.chat_ai_secret_ok(p_secret) then raise exception 'NO_SECRET'; end if;
  select coalesce(p.name, 'مجهول الهوية') into v_name from mawzafin.people p where p.id = p_person_id;
  select array_agg(distinct t.fcm_token) into v_tokens
  from mawzafin.push_tokens t join mawzafin.people p on p.id = t.person_id
  where mawzafin._is_owner(p.id);
  perform mawzafin.push_send(v_tokens, 'رسالة محتاجة ردك في درشة منطقتنا', coalesce(v_name, 'مستخدم') || ': ' || left(p_body, 90), 'chat');
  return jsonb_build_object('ok', true, 'tokens', coalesce(array_length(v_tokens, 1), 0));
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.chat_ai_recent(p_secret text, p_person_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare v timestamptz;
begin
  if not mawzafin.chat_ai_secret_ok(p_secret) then raise exception 'NO_SECRET'; end if;
  select max(created_at) into v from mawzafin.chat_ai_replies
  where person_id = p_person_id and outcome in ('reply','escalate');
  return jsonb_build_object('last', v);
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.chat_ai_retry()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare v_url text; v_secret text; r record; n int := 0;
begin
  select url, secret into v_url, v_secret from mawzafin.chat_ai_config where id = 1;
  if coalesce(v_url, '') = '' then return 0; end if;
  for r in
    select m.id
    from mawzafin.chat_messages m
    join mawzafin.people p on p.id = m.person_id
    left join mawzafin.chat_ai_replies rep on rep.message_id = m.id
    left join mawzafin.chat_ai_attempts a on a.message_id = m.id
    where m.created_at > now() - interval '20 minutes'
      and coalesce(m.is_support, false) = false
      and coalesce(p.is_owner, false) = false
      and length(coalesce(m.body, '')) >= 2
      and rep.id is null
      and coalesce(a.attempts, 0) < 3
    order by m.created_at
    limit 5
  loop
    perform net.http_post(
      url := v_url,
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-chat-secret', coalesce(v_secret, ''), 'Authorization', 'Bearer YOUR-PUBLISHABLE-KEY'),
      body := jsonb_build_object('message_id', r.id),
      timeout_milliseconds := 15000
    );
    insert into mawzafin.chat_ai_attempts (message_id, attempts, last_at) values (r.id, 1, now())
    on conflict (message_id) do update set attempts = mawzafin.chat_ai_attempts.attempts + 1, last_at = now();
    n := n + 1;
  end loop;
  return n;
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.chat_ai_say(p_secret text, p_body text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare v_id text; v_bot uuid;
begin
  if not mawzafin.chat_ai_secret_ok(p_secret) then raise exception 'NO_SECRET'; end if;
  select id into v_bot from mawzafin.people where name = 'مساعد الموظفين' and token_hash is null limit 1;
  if v_bot is null then raise exception 'NO_BOT'; end if;
  insert into mawzafin.chat_messages (id, person_id, author, body)
  values ('msg-' || replace(gen_random_uuid()::text, '-', ''), v_bot, 'مساعد الموظفين', p_body)
  returning id into v_id;
  return jsonb_build_object('ok', true, 'id', v_id);
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.chat_ai_secret_ok(p_secret text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
  select coalesce((select c.secret from mawzafin.chat_ai_config c where c.id = 1), '') <> ''
     and (select c.secret from mawzafin.chat_ai_config c where c.id = 1) = coalesce(p_secret, '');
$function$
;

CREATE OR REPLACE FUNCTION mawzafin.chat_ai_shops(p_secret text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare v jsonb;
begin
  if not mawzafin.chat_ai_secret_ok(p_secret) then raise exception 'NO_SECRET'; end if;
  select coalesce(jsonb_agg(t.name), '[]'::jsonb) into v
  from (select name from mawzafin.shops where coalesce(name,'') <> '' limit 12) t;
  return v;
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.chat_delete(p_token text, p_message_id text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare pid uuid; v_owner boolean; v_mine boolean;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  v_owner := coalesce((select o.is_owner from mawzafin.people o where o.id = pid), false);
  select (c.person_id = pid) into v_mine from mawzafin.chat_messages c where c.id = p_message_id;
  if v_mine is null then raise exception 'NOT_FOUND'; end if;
  if not v_owner and not v_mine then raise exception 'NOT_YOURS'; end if;
  update mawzafin.chat_messages set deleted_at = now(), deleted_by = pid where id = p_message_id and deleted_at is null;
  if not found then raise exception 'NOT_FOUND'; end if;
  return jsonb_build_object('ok', true, 'id', p_message_id);
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.chat_mark_read(p_token text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare pid uuid;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  insert into mawzafin.chat_reads (person_id, last_at) values (pid, now())
  on conflict (person_id) do update set last_at = now();
  return jsonb_build_object('ok', true);
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.chat_media_guard()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
begin
    if new.photo_key is null then return new; end if;
    if exists (select 1 from mawzafin.people p where p.id = new.person_id and p.is_owner) then return new; end if;
    raise exception 'OWNER_ONLY_MEDIA';
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.chat_media_send(p_token text, p_path text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare pid uuid; v_id text;
begin
    pid := mawzafin._pid(p_token);
    if pid is null then raise exception 'NO_SESSION'; end if;
    if not exists (select 1 from mawzafin.people p where p.id = pid and p.is_owner) then raise exception 'OWNER_ONLY'; end if;
    if coalesce(btrim(p_path), '') = '' then raise exception 'EMPTY'; end if;
    v_id := 'msg-' || replace(gen_random_uuid()::text, '-', '');
    insert into mawzafin.chat_messages (id, person_id, author, body, photo_key, media_kind)
    values (v_id, pid, 'صاحب التطبيق', '', p_path, case when p_path like '%.mp4' then 'video' else 'photo' end);
    return jsonb_build_object('ok', true, 'id', v_id);
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.chat_presence(p_token text, p_scope text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare pid uuid; v_owner boolean; v_scope text;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  v_owner := mawzafin._is_owner(pid);
  v_scope := coalesce(nullif(btrim(coalesce(p_scope, '')), ''), 'public');
  if v_scope <> 'public' then
    if not exists (select 1 from mawzafin.chat_dms d where d.id = v_scope and (d.a = pid or d.b = pid)) then
      raise exception 'NO_ACCESS';
    end if;
  end if;
  return jsonb_build_object('ok', true,
    'reads', (select coalesce(jsonb_agg(jsonb_build_object('at', r.last_at,
                'name', case when v_owner then p.name end,
                'owner', coalesce(p.is_owner, false)) order by r.last_at desc), '[]'::jsonb)
              from mawzafin.chat_reads r join mawzafin.people p on p.id = r.person_id
              where r.person_id <> pid and r.last_at > now() - interval '1 hour'),
    'typing', (select coalesce(jsonb_agg(jsonb_build_object(
                'name', case when v_owner then p.name end,
                'owner', coalesce(p.is_owner, false))), '[]'::jsonb)
              from mawzafin.chat_typing t join mawzafin.people p on p.id = t.person_id
              where t.scope = v_scope and t.person_id <> pid and t.at > now() - interval '12 seconds'));
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.chat_typing_set(p_token text, p_scope text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare pid uuid; v_scope text;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  v_scope := coalesce(nullif(btrim(coalesce(p_scope, '')), ''), 'public');
  if v_scope <> 'public' then
    if not exists (select 1 from mawzafin.chat_dms d where d.id = v_scope and (d.a = pid or d.b = pid)) then
      raise exception 'NO_ACCESS';
    end if;
  end if;
  insert into mawzafin.chat_typing (scope, person_id, at) values (v_scope, pid, now())
  on conflict (scope, person_id) do update set at = now();
  delete from mawzafin.chat_typing where at < now() - interval '5 minutes';
  return jsonb_build_object('ok', true);
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.daily_prices()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'mawzafin', 'public'
AS $function$
  select jsonb_build_object(
    'today', to_char((now() at time zone 'Africa/Cairo')::date, 'YYYY-MM-DD'),
    'rows', coalesce((select jsonb_agg(jsonb_build_object(
        'key', key, 'section', section, 'label', label_ar, 'unit', unit_ar,
        'min', min_value, 'max', max_value, 'single', single_value,
        'source_name', source_name, 'source_url', source_url,
        'source_date', to_char((source_updated_at at time zone 'Africa/Cairo')::date, 'YYYY-MM-DD'),
        'source_at', to_char(source_updated_at at time zone 'Africa/Cairo', 'HH24:MI')
      ) order by sort_order, key) from mawzafin.daily_prices), '[]'::jsonb)
  );
$function$
;

CREATE OR REPLACE FUNCTION mawzafin.dm_delete(p_token text, p_message_id text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare pid uuid; v_owner boolean; v_from uuid;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  v_owner := coalesce((select o.is_owner from mawzafin.people o where o.id = pid), false);
  select m.from_person into v_from from mawzafin.chat_dm_messages m where m.id = p_message_id;
  if v_from is null then raise exception 'NOT_FOUND'; end if;
  if not v_owner and v_from <> pid then raise exception 'NOT_YOURS'; end if;
  update mawzafin.chat_dm_messages set deleted_at = now(), deleted_by = pid where id = p_message_id and deleted_at is null;
  if not found then raise exception 'NOT_FOUND'; end if;
  return jsonb_build_object('ok', true, 'id', p_message_id);
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.dm_list(p_token text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare pid uuid; v_owner boolean;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  v_owner := mawzafin._is_owner(pid);
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', d.id,
      'peer', mawzafin._dm_peer_label(pid, case when pid = d.a then d.b else d.a end),
      'last', (select left(m.body, 60) from mawzafin.chat_dm_messages m where m.dm_id = d.id order by m.created_at desc limit 1),
      'last_at', d.last_at,
      'unread', (select count(*) from mawzafin.chat_dm_messages m where m.dm_id = d.id
                 and m.from_person <> pid
                 and (case when pid = d.a then m.seen_by_a else m.seen_by_b end) = false)
    ) order by d.last_at desc)
    from mawzafin.chat_dms d where d.a = pid or d.b = pid), '[]'::jsonb);
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.dm_open(p_token text, p_message_id text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare pid uuid; v_peer uuid; v_id text;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  select person_id into v_peer from mawzafin.chat_messages where id = p_message_id and deleted_at is null;
  if v_peer is null then raise exception 'NOT_FOUND'; end if;
  if v_peer = pid then raise exception 'SELF'; end if;
  if exists (select 1 from mawzafin.people p where p.id = v_peer and p.token_hash is null) then raise exception 'NO_DM'; end if;
  insert into mawzafin.chat_dms (id, a, b)
  values ('dm-' || replace(gen_random_uuid()::text, '-', ''), least(pid, v_peer), greatest(pid, v_peer))
  on conflict (a, b) do update set last_at = mawzafin.chat_dms.last_at
  returning id into v_id;
  return mawzafin._dm_payload(pid, v_id);
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.dm_open_person(p_token text, p_person uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare pid uuid; v_id text;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  if not mawzafin._is_owner(pid) then raise exception 'NOT_OWNER'; end if;
  if p_person is null or p_person = pid then raise exception 'SELF'; end if;
  v_id := mawzafin._dm_find(pid, p_person);
  if v_id is null then v_id := mawzafin._dm_make(pid, p_person); end if;
  return jsonb_build_object('ok', true, 'id', v_id);
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.dm_send(p_token text, p_dm text, p_body text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare pid uuid; d mawzafin.chat_dms; v_id text; v_body text;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  select * into d from mawzafin.chat_dms where id = p_dm;
  if d.id is null then raise exception 'NOT_FOUND'; end if;
  if pid is distinct from d.a and pid is distinct from d.b then raise exception 'NO_ACCESS'; end if;
  v_body := btrim(coalesce(p_body, ''));
  if length(v_body) < 1 then raise exception 'EMPTY'; end if;
  if length(v_body) > 1000 then v_body := left(v_body, 1000); end if;
  v_id := 'dmm-' || replace(gen_random_uuid()::text, '-', '');
  insert into mawzafin.chat_dm_messages (id, dm_id, from_person, body) values (v_id, d.id, pid, v_body);
  update mawzafin.chat_dms set last_at = now() where id = d.id;
  return jsonb_build_object('ok', true, 'id', v_id);
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.dm_thread(p_token text, p_dm text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare pid uuid;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  return mawzafin._dm_payload(pid, p_dm);
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.driver_ask(p_token text, p_registration_id text, p_body text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare pid uuid; v_body text; v_id text; v_recent int; v_owner uuid; v_dm text;
begin
  pid := mawzafin._pid(p_token); if pid is null then raise exception 'NO_SESSION'; end if;
  select r.person_id into v_owner from mawzafin.registrations r where r.id = p_registration_id and r.kind = 'driver';
  if v_owner is null then raise exception 'NOT_FOUND'; end if;
  if v_owner = pid then raise exception 'SELF'; end if;
  v_body := left(btrim(coalesce(p_body, '')), 1000);
  if length(v_body) < 2 then raise exception 'BAD_REQUEST'; end if;
  select count(*) into v_recent from mawzafin.driver_requests where person_id = pid and created_at > now() - interval '1 hour';
  if v_recent >= 10 then raise exception 'TOO_MANY'; end if;
  v_id := 'dr_' || replace(gen_random_uuid()::text, '-', '');
  insert into mawzafin.driver_requests (id, registration_id, person_id, body) values (v_id, p_registration_id, pid, v_body);
  v_dm := mawzafin._dm_make(pid, v_owner);
  return jsonb_build_object('ok', true, 'id', v_id, 'dm', v_dm);
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.driver_ask_badge(p_token text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare pid uuid; v_owner boolean; v_n int;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  v_owner := mawzafin._is_owner(pid);
  if v_owner then
    select count(*) into v_n from mawzafin.ask_messages m where not m.from_owner and not m.seen_by_owner;
  else
    select count(*) into v_n
    from mawzafin.ask_messages m join mawzafin.driver_requests r on r.id = m.request_id
    where r.person_id = pid and m.from_owner and not m.seen_by_person;
  end if;
  return jsonb_build_object('ok', true, 'unseen', v_n);
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.driver_ask_delete(p_token text, p_message_id text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare pid uuid; v_owner boolean; v_from uuid;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  v_owner := coalesce((select o.is_owner from mawzafin.people o where o.id = pid), false);
  select q.person_id into v_from from mawzafin.ask_messages m join mawzafin.requests q on q.id = m.request_id where m.id::text = p_message_id;
  if v_from is null then raise exception 'NOT_FOUND'; end if;
  if not v_owner and v_from <> pid then raise exception 'NOT_YOURS'; end if;
  update mawzafin.ask_messages set deleted_at = now(), deleted_by = pid where id::text = p_message_id and deleted_at is null;
  if not found then raise exception 'NOT_FOUND'; end if;
  return jsonb_build_object('ok', true, 'id', p_message_id);
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.driver_ask_mine(p_token text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare pid uuid;
begin
  pid := mawzafin._pid(p_token); if pid is null then raise exception 'NO_SESSION'; end if;
  return jsonb_build_object('ok', true, 'items', coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', r.id, 'body', r.body, 'at', r.created_at,
      'unseen', (select count(*) from mawzafin.ask_messages m where m.request_id = r.id and m.from_owner and not m.seen_by_person),
      'last', (select left(m.body, 60) from mawzafin.ask_messages m where m.request_id = r.id order by m.created_at desc limit 1),
      'dm', mawzafin._dm_find(r.person_id, (select g.person_id from mawzafin.registrations g where g.id = r.registration_id))
    ) order by r.created_at desc)
    from mawzafin.driver_requests r where r.person_id = pid), '[]'::jsonb));
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.driver_ask_send(p_token text, p_request_id text, p_body text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare pid uuid; v_person uuid; v_owner boolean; v_body text; v_id bigint;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  v_body := btrim(coalesce(p_body, ''));
  if length(v_body) < 1 then raise exception 'EMPTY'; end if;
  if length(v_body) > 1000 then v_body := left(v_body, 1000); end if;
  select r.person_id into v_person from mawzafin.driver_requests r where r.id = p_request_id;
  if v_person is null then raise exception 'NOT_FOUND'; end if;
  v_owner := mawzafin._is_owner(pid);
  if not v_owner and v_person <> pid then raise exception 'NO_ACCESS'; end if;
  insert into mawzafin.ask_messages (request_id, from_owner, body, seen_by_owner, seen_by_person)
  values (p_request_id, v_owner, v_body, v_owner, not v_owner)
  returning id into v_id;
  return jsonb_build_object('ok', true, 'id', v_id);
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.driver_ask_thread(p_token text, p_request_id text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare pid uuid; v_person uuid; v_owner boolean; v_row mawzafin.driver_requests;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  select * into v_row from mawzafin.driver_requests r where r.id = p_request_id;
  if v_row.id is null then raise exception 'NOT_FOUND'; end if;
  v_owner := mawzafin._is_owner(pid);
  if not v_owner and v_row.person_id is distinct from pid then raise exception 'NO_ACCESS'; end if;
  if v_owner then
    update mawzafin.ask_messages set seen_by_owner = true where request_id = p_request_id and not from_owner and not seen_by_owner;
  else
    update mawzafin.ask_messages set seen_by_person = true where request_id = p_request_id and from_owner and not seen_by_person;
  end if;
  return jsonb_build_object('ok', true,
    'request', jsonb_build_object('id', v_row.id, 'body', v_row.body, 'at', v_row.created_at),
    'messages', coalesce((
      select jsonb_agg(jsonb_build_object('id', m.id, 'body', m.body, 'at', m.created_at, 'mine', (m.from_owner = v_owner)) order by m.created_at)
      from mawzafin.ask_messages m where m.request_id = p_request_id), '[]'::jsonb));
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.driver_ask_unseen_map(p_token text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare pid uuid; v_owner boolean; v_out jsonb;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  v_owner := mawzafin._is_owner(pid);
  if v_owner then
    select coalesce(jsonb_object_agg(m.request_id, m.n), '{}'::jsonb) into v_out from (
      select request_id, count(*) as n from mawzafin.ask_messages
      where not from_owner and not seen_by_owner group by request_id) m;
  else
    select coalesce(jsonb_object_agg(m.request_id, m.n), '{}'::jsonb) into v_out from (
      select am.request_id, count(*) as n from mawzafin.ask_messages am
      join mawzafin.driver_requests r on r.id = am.request_id
      where r.person_id = pid and am.from_owner and not am.seen_by_person group by am.request_id) m;
  end if;
  return jsonb_build_object('ok', true, 'map', v_out);
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.driver_inbox(p_token text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare pid uuid;
begin
  pid := mawzafin._pid(p_token); if pid is null then raise exception 'NO_SESSION'; end if;
  if not mawzafin._is_owner(pid) then raise exception 'NOT_OWNER'; end if;
  return coalesce((
    select jsonb_agg(s.row order by s.row_at desc) from (
      select q.created_at as row_at,
             jsonb_build_object('id', q.id, 'body', q.body, 'seen', q.seen, 'created_at', q.created_at,
               'kind', r.kind, 'driver', r.name, 'driver_phone', r.phone,
               'from_name', coalesce(p.name, 'مجهول'),
               'dm', mawzafin._dm_find(q.person_id, r.person_id)) as row
      from mawzafin.driver_requests q
      join mawzafin.registrations r on r.id = q.registration_id
      left join mawzafin.people p on p.id = q.person_id
      union all
      select a.created_at as row_at,
             jsonb_build_object('id', a.id, 'body', a.body, 'seen', a.seen, 'created_at', a.created_at,
               'kind', 'market', 'driver', m.title, 'driver_phone', m.phone,
               'from_name', coalesce(p2.name, 'مجهول'),
               'dm', mawzafin._dm_find(a.person_id, m.person_id)) as row
      from mawzafin.market_asks a
      join mawzafin.market_ads m on m.id = a.ad_id
      left join mawzafin.people p2 on p2.id = a.person_id
    ) s), '[]'::jsonb);
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.driver_inbox_seen(p_token text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare pid uuid;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  if not mawzafin._is_owner(pid) then raise exception 'NOT_OWNER'; end if;
  update mawzafin.driver_requests set seen = true where seen = false;
  update mawzafin.market_asks set seen = true where seen = false;
  return jsonb_build_object('ok', true);
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.driver_public()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
begin
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', r.id,
      'name', r.name,
      'vehicle', coalesce(r.data->>'vehicle', ''),
      'area', coalesce(r.data->>'area', ''),
      'hours', coalesce(r.data->>'hours', ''),
      'available', r.available
    ) order by r.available desc, r.created_at desc)
    from mawzafin.registrations r where r.kind = 'driver'
  ), '[]'::jsonb);
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.driver_set(p_token text, p_on boolean, p_vehicle text DEFAULT 'any'::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare pid uuid; v text;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  v := case when p_vehicle in ('tuktuk', 'taxi', 'car') then p_vehicle else 'any' end;
  if coalesce(p_on, false) then
    insert into mawzafin.drivers (person_id, vehicle, updated_at)
      values (pid, v, now())
      on conflict (person_id) do update set vehicle = excluded.vehicle, updated_at = now();
  else
    delete from mawzafin.drivers where person_id = pid;
  end if;
  return jsonb_build_object('ok', true, 'on', coalesce(p_on, false), 'vehicle', v);
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.driver_state(p_token text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare pid uuid; v_vehicle text;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then return jsonb_build_object('ok', false, 'on', false, 'vehicle', 'any'); end if;
  select vehicle into v_vehicle from mawzafin.drivers where person_id = pid;
  return jsonb_build_object('ok', true, 'on', v_vehicle is not null, 'vehicle', coalesce(v_vehicle, 'any'));
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.log_sign_in(p_name text, p_hash text, p_outcome text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare v_headers jsonb; v_ip text; v_ua text; v_raw text;
begin
  begin
    v_headers := coalesce(nullif(current_setting('request.headers', true), '')::jsonb, '{}'::jsonb);
  exception when others then v_headers := '{}'::jsonb;
  end;
  v_raw := nullif(btrim(coalesce(v_headers->>'x-forwarded-for', v_headers->>'x-real-ip', '')), '');
  if v_raw is not null then
    v_ip := nullif(btrim(regexp_replace(v_raw, '^.*,', '')), '');
  end if;
  v_ua := coalesce(v_headers->>'user-agent', '');
  insert into mawzafin.sign_in_log (name, token_hash, ip, ua, outcome)
  values (nullif(btrim(coalesce(p_name, '')), ''), p_hash, v_ip, nullif(v_ua, ''), p_outcome);
  delete from mawzafin.sign_in_log where at < now() - interval '30 days';
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.market_add(p_token text, p_title text, p_price text, p_category text, p_area text, p_body text, p_phone text, p_photo text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare pid uuid; v_title text; v_body text; v_price text; v_area text; v_cat text; v_phone text; v_photo text; v_id text; v_recent int;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  v_title := left(btrim(coalesce(p_title, '')), 80);
  v_body := left(btrim(coalesce(p_body, '')), 600);
  v_price := left(btrim(coalesce(p_price, '')), 24);
  v_area := left(btrim(coalesce(p_area, '')), 40);
  v_cat := left(btrim(coalesce(p_category, '')), 40);
  v_phone := left(btrim(coalesce(p_phone, '')), 30);
  if length(v_title) < 2 then raise exception 'BAD_TITLE'; end if;
  if length(regexp_replace(v_phone, '[^0-9]', '', 'g')) < 8 then raise exception 'BAD_PHONE'; end if;
  if v_cat = '' then v_cat := 'حاجات تانية'; end if;
  v_photo := nullif(btrim(coalesce(p_photo, '')), '');
  if v_photo is not null and v_photo not like 'market/%' then raise exception 'BAD_PHOTO'; end if;
  select count(*) into v_recent from mawzafin.market_ads
   where person_id = pid and created_at > now() - interval '24 hours' and status <> 'deleted';
  if v_recent >= 10 then raise exception 'TOO_MANY'; end if;
  v_id := 'ma-' || substr(md5(random()::text), 1, 10);
  insert into mawzafin.market_ads (id, person_id, title, body, price, category, area, phone, photo_key)
  values (v_id, pid, v_title, v_body, v_price, v_cat, v_area, v_phone, v_photo);
  return jsonb_build_object('ok', true, 'id', v_id);
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.market_add(p_token text, p_title text, p_price text, p_category text, p_area text, p_body text, p_photo text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare pid uuid; v_title text; v_body text; v_price text; v_area text; v_cat text; v_photo text; v_id text; v_recent int;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  v_title := left(btrim(coalesce(p_title, '')), 80);
  v_body := left(btrim(coalesce(p_body, '')), 600);
  v_price := left(btrim(coalesce(p_price, '')), 24);
  v_area := left(btrim(coalesce(p_area, '')), 40);
  v_cat := left(btrim(coalesce(p_category, '')), 40);
  if length(v_title) < 2 then raise exception 'BAD_TITLE'; end if;
  if v_cat = '' then v_cat := 'حاجات تانية'; end if;
  v_photo := nullif(btrim(coalesce(p_photo, '')), '');
  if v_photo is not null and v_photo not like 'market/%' then raise exception 'BAD_PHOTO'; end if;
  select count(*) into v_recent from mawzafin.market_ads
   where person_id = pid and created_at > now() - interval '24 hours' and status <> 'deleted';
  if v_recent >= 10 then raise exception 'TOO_MANY'; end if;
  v_id := 'ma-' || substr(md5(random()::text), 1, 10);
  insert into mawzafin.market_ads (id, person_id, title, body, price, category, area, photo_key)
  values (v_id, pid, v_title, v_body, v_price, v_cat, v_area, v_photo);
  return jsonb_build_object('ok', true, 'id', v_id);
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.market_ask(p_token text, p_ad text, p_body text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare pid uuid; v_body text; v_id text; v_seller uuid;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  v_body := btrim(coalesce(p_body, ''));
  if length(v_body) < 1 then raise exception 'EMPTY'; end if;
  select person_id into v_seller from mawzafin.market_ads where id = p_ad and status <> 'deleted';
  if v_seller is null then raise exception 'NOT_FOUND'; end if;
  if v_seller = pid then raise exception 'SELF'; end if;
  v_id := 'mk-' || substr(md5(random()::text), 1, 10);
  insert into mawzafin.market_asks (id, ad_id, person_id, body) values (v_id, p_ad, pid, left(v_body, 1000));
  return jsonb_build_object('ok', true, 'id', v_id);
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.market_list(p_token text, p_search text DEFAULT ''::text, p_area text DEFAULT ''::text, p_category text DEFAULT ''::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare pid uuid; v_owner boolean; v_search text; v_area text; v_cat text;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  v_owner := mawzafin._is_owner(pid);
  v_search := btrim(coalesce(p_search, ''));
  v_area := btrim(coalesce(p_area, ''));
  v_cat := btrim(coalesce(p_category, ''));
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', a.id, 'title', a.title, 'body', a.body, 'price', a.price, 'category', a.category,
      'area', a.area, 'photo', a.photo_key, 'status', a.status, 'created_at', a.created_at,
      'mine', a.person_id = pid,
      'phone', case when v_owner or a.person_id = pid then a.phone else null end,
      'seller', case when v_owner then coalesce(p.name, 'مجهول') else null end
    ) order by a.created_at desc)
    from mawzafin.market_ads a left join mawzafin.people p on p.id = a.person_id
    where a.status = 'active'
      and (v_search = '' or a.title ilike '%' || v_search || '%' or a.body ilike '%' || v_search || '%')
      and (v_area = '' or a.area ilike '%' || v_area || '%')
      and (v_cat = '' or v_cat = 'الكل' or a.category = v_cat)
    limit 60), '[]'::jsonb);
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.market_mine(p_token text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare pid uuid;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', a.id, 'title', a.title, 'body', a.body, 'price', a.price, 'category', a.category,
      'area', a.area, 'photo', a.photo_key, 'status', a.status, 'created_at', a.created_at,
      'mine', true, 'phone', a.phone
    ) order by a.created_at desc)
    from mawzafin.market_ads a where a.person_id = pid and a.status <> 'deleted'), '[]'::jsonb);
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.market_remove(p_token text, p_id text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare pid uuid;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  update mawzafin.market_ads set status = 'deleted', updated_at = now()
   where id = p_id and (person_id = pid or mawzafin._is_owner(pid));
  if not found then raise exception 'NOT_FOUND'; end if;
  return jsonb_build_object('ok', true);
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.market_update(p_token text, p_id text, p_title text, p_price text, p_category text, p_area text, p_body text, p_photo text DEFAULT NULL::text, p_status text DEFAULT 'active'::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare pid uuid; v_title text; v_body text; v_price text; v_area text; v_cat text; v_photo text; v_status text;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  v_title := left(btrim(coalesce(p_title, '')), 80);
  v_body := left(btrim(coalesce(p_body, '')), 600);
  v_price := left(btrim(coalesce(p_price, '')), 24);
  v_area := left(btrim(coalesce(p_area, '')), 40);
  v_cat := left(btrim(coalesce(p_category, '')), 40);
  v_photo := nullif(btrim(coalesce(p_photo, '')), '');
  v_status := case when coalesce(p_status, '') in ('active','sold') then p_status else 'active' end;
  if length(v_title) < 2 then raise exception 'BAD_TITLE'; end if;
  if v_cat = '' then v_cat := 'حاجات تانية'; end if;
  if v_photo is not null and v_photo not like 'market/%' then raise exception 'BAD_PHOTO'; end if;
  update mawzafin.market_ads
     set title = v_title, body = v_body, price = v_price, category = v_cat, area = v_area,
         photo_key = coalesce(v_photo, photo_key), status = v_status, updated_at = now()
   where id = p_id and person_id = pid;
  if not found then raise exception 'NOT_FOUND'; end if;
  return jsonb_build_object('ok', true);
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.market_update(p_token text, p_id text, p_title text, p_price text, p_category text, p_area text, p_body text, p_phone text, p_photo text DEFAULT NULL::text, p_status text DEFAULT 'active'::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare pid uuid; v_title text; v_body text; v_price text; v_area text; v_cat text; v_phone text; v_photo text; v_status text;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  v_title := left(btrim(coalesce(p_title, '')), 80);
  v_body := left(btrim(coalesce(p_body, '')), 600);
  v_price := left(btrim(coalesce(p_price, '')), 24);
  v_area := left(btrim(coalesce(p_area, '')), 40);
  v_cat := left(btrim(coalesce(p_category, '')), 40);
  v_phone := left(btrim(coalesce(p_phone, '')), 30);
  if length(v_title) < 2 then raise exception 'BAD_TITLE'; end if;
  if length(regexp_replace(v_phone, '[^0-9]', '', 'g')) < 8 then raise exception 'BAD_PHONE'; end if;
  if v_cat = '' then v_cat := 'حاجات تانية'; end if;
  v_photo := nullif(btrim(coalesce(p_photo, '')), '');
  v_status := case when coalesce(p_status, '') in ('active','sold') then p_status else 'active' end;
  if v_photo is not null and v_photo not like 'market/%' then raise exception 'BAD_PHOTO'; end if;
  update mawzafin.market_ads
     set title = v_title, body = v_body, price = v_price, category = v_cat, area = v_area,
         phone = v_phone, photo_key = coalesce(v_photo, photo_key), status = v_status, updated_at = now()
   where id = p_id and person_id = pid;
  if not found then raise exception 'NOT_FOUND'; end if;
  return jsonb_build_object('ok', true);
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.my_phone(p_token text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin', 'extensions'
AS $function$
declare pid uuid; v_phone text;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  select phone into v_phone from mawzafin.people where id = pid;
  return jsonb_build_object('set', v_phone is not null);
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.notifications(p_token text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare pid uuid; v_seen timestamptz; v_items jsonb; v_unread int;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  select seen_at into v_seen from mawzafin.notif_seen where person_id = pid;
  if v_seen is null then
    insert into mawzafin.notif_seen (person_id, seen_at) values (pid, now()) on conflict (person_id) do nothing;
    v_seen := now();
  end if;
  with my_rides as (
    select r.id from mawzafin.rides r where r.created_by = pid or r.driver_id = pid
      or exists (select 1 from mawzafin.ride_members m where m.ride_id = r.id and m.person_id = pid)
  ), has_driven as (
    select exists(select 1 from mawzafin.rides r where r.driver_id = pid) as yes
  ), my_last_chat as (
    select coalesce(max(c.created_at), now() - interval '24 hours') as at from mawzafin.chat_messages c where c.person_id = pid
  ), items as (
    select 'ride_new'::text as kind, r.id as ref, null::text as shop_id, r.created_at as at,
      'طلب مشوار جديد: ' || r.kind || ' من ' || r.from_place || ' لـ ' || r.to_place as title
    from mawzafin.rides r, has_driven d
    where d.yes and r.status = 'open' and r.created_by is distinct from pid and r.created_at > now() - interval '12 hours'
    union all
    select 'ride_message', m.ride_id, null, max(m.created_at),
      case when count(*) = 1 then 'رسالة جديدة في شات المشوار' else 'رسائل جديدة في شات المشوار (' || count(*) || ')' end
    from mawzafin.ride_messages m
    where m.ride_id in (select id from my_rides) and m.person_id is distinct from pid and m.created_at > now() - interval '24 hours'
    group by m.ride_id
    union all
    select 'chat', null, null, max(c.created_at),
      case when count(*) = 1 then 'رسالة جديدة في دردشة منطقتنا' else 'رسائل جديدة في دردشة منطقتنا (' || count(*) || ')' end
    from mawzafin.chat_messages c, my_last_chat l
    where c.person_id is distinct from pid and c.created_at > l.at and c.created_at > now() - interval '24 hours'
    having count(*) > 0
    union all
    select 'shop_review', rv.id, s.id, rv.created_at, 'تقييم جديد على محلك: ' || s.name
    from mawzafin.reviews rv join mawzafin.shops s on s.id = rv.shop_id
    where s.created_by = pid and rv.person_id is distinct from pid
    union all
    select 'review_reply', rv.id, rv.shop_id, coalesce(rv.replied_at, rv.created_at), 'رد جديد على تقييمك'
    from mawzafin.reviews rv where rv.person_id = pid and rv.reply is not null
    union all
    select 'ask_new', t.id, t.shop_id, max(m.created_at), 'سؤال جديد على محلك: ' || coalesce(s.name, '')
    from mawzafin.shop_threads t join mawzafin.shops s on s.id = t.shop_id join mawzafin.shop_messages m on m.thread_id = t.id
    where s.created_by = pid and not m.from_owner and not m.seen_by_owner and m.deleted_at is null
    group by t.id, t.shop_id, s.name
    union all
    select 'ask_reply', t.id, t.shop_id, max(m.created_at), 'رد من المحل على سؤالك'
    from mawzafin.shop_threads t join mawzafin.shop_messages m on m.thread_id = t.id
    where t.customer_id = pid and m.from_owner and not m.seen_by_customer and m.deleted_at is null
    group by t.id, t.shop_id
    union all
    select 'ask_any', t.id, t.shop_id, max(m.created_at),
      'رسالة من ' || coalesce(nullif(btrim(p.name), ''), 'مجهول') || ' لمحل ' || coalesce(s.name, '')
    from mawzafin.shop_threads t
    join mawzafin.shops s on s.id = t.shop_id
    join mawzafin.shop_messages m on m.thread_id = t.id
    left join mawzafin.people p on p.id = t.customer_id
    where coalesce((select o.is_owner from mawzafin.people o where o.id = pid), false)
      and t.customer_id <> pid
      and not m.from_owner and m.deleted_at is null and m.created_at > now() - interval '24 hours'
    group by t.id, t.shop_id, s.name, p.name
  ), recent as (select * from items order by at desc limit 25)
  select coalesce(jsonb_agg(jsonb_build_object('kind', kind, 'ref', ref, 'shop', shop_id, 'at', at, 'title', title, 'unread', at > v_seen) order by at desc), '[]'::jsonb) into v_items from recent;
  select count(*) into v_unread from jsonb_array_elements(v_items) e where (e->>'unread')::boolean;
  return jsonb_build_object('items', v_items, 'unread', v_unread);
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.notifications_seen(p_token text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare pid uuid;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  insert into mawzafin.notif_seen (person_id, seen_at) values (pid, now())
    on conflict (person_id) do update set seen_at = now();
  return jsonb_build_object('ok', true);
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.online_people(p_token text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare pid uuid;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  if not mawzafin._is_owner(pid) then raise exception 'NOT_OWNER'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'at', p.last_seen, 'owner', coalesce(p.is_owner,false)) order by p.last_seen desc)
    from (select id, name, last_seen, is_owner from mawzafin.people
           where last_seen >= now() - interval '15 minutes' and coalesce(name,'') <> ''
           order by last_seen desc limit 30) p), '[]'::jsonb);
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.owner_chat_names(p_token text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare pid uuid; v_owner boolean;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  select coalesce(p.is_owner, false) into v_owner from mawzafin.people p where p.id = pid;
  if not coalesce(v_owner, false) then raise exception 'NOT_OWNER'; end if;
  return jsonb_build_object(
    'chat', (
      select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'person', m.person_id, 'name', coalesce(nullif(p.name, ''), 'بدون اسم'), 'joined', p.created_at) order by m.created_at), '[]'::jsonb)
      from mawzafin.chat_messages m left join mawzafin.people p on p.id = m.person_id
    ),
    'ride_messages', (
      select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'person', x.person_id, 'name', coalesce(nullif(p.name, ''), 'بدون اسم'), 'joined', p.created_at) order by x.created_at), '[]'::jsonb)
      from mawzafin.ride_messages x left join mawzafin.people p on p.id = x.person_id
    )
  );
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.owner_inbox(p_token text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare pid uuid; v_owner boolean;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  select is_owner into v_owner from mawzafin.people where id = pid;
  if v_owner is not true then raise exception 'NOT_OWNER'; end if;
  return jsonb_build_object(
    'suggestions', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', s.id, 'kind', 'suggestion',
        'name', coalesce(nullif(btrim(p.name), ''), 'مجهول'),
        'mine', (s.person_id = pid),
        'body', s.body, 'created_at', s.created_at, 'reply', s.reply, 'replied_at', s.replied_at
      ) order by s.created_at desc)
      from mawzafin.suggestions s left join mawzafin.people p on p.id = s.person_id), '[]'::jsonb),
    'complaints', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', c.id, 'kind', 'complaint',
        'name', coalesce(nullif(btrim(p.name), ''), 'مجهول'),
        'mine', (c.person_id = pid),
        'body', c.body, 'reason', c.reason, 'target', c.target,
        'created_at', c.created_at, 'reply', c.reply, 'replied_at', c.replied_at
      ) order by c.created_at desc)
      from mawzafin.complaints c left join mawzafin.people p on p.id = c.person_id), '[]'::jsonb)
  );
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.owner_person(p_token text, p_person uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin', 'extensions'
AS $function$
declare pid uuid; v_owner boolean; r record; c_shops int; c_ads int; c_asks int; c_reviews int; c_rides int; c_regs int; c_reports int;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  select coalesce(p.is_owner, false) into v_owner from mawzafin.people p where p.id = pid;
  if not coalesce(v_owner, false) then raise exception 'NOT_OWNER'; end if;
  select p.id, p.name, p.phone, p.created_at, p.last_seen, p.photo_key into r from mawzafin.people p where p.id = p_person;
  if r.id is null then raise exception 'NOT_FOUND'; end if;
  select count(*) into c_shops from mawzafin.shops s where s.created_by = r.id;
  select count(*) into c_ads from mawzafin.market_ads a where a.person_id = r.id;
  select count(*) into c_asks from mawzafin.market_asks a where a.person_id = r.id;
  select count(*) into c_reviews from mawzafin.reviews v where v.person_id = r.id;
  select count(*) into c_rides from mawzafin.rides rd where rd.created_by = r.id or rd.driver_id = r.id;
  select count(*) into c_regs from mawzafin.registrations g where g.person_id = r.id;
  select count(*) into c_reports from mawzafin.complaints c where c.person_id = r.id;
  return jsonb_build_object(
    'id', r.id, 'name', coalesce(nullif(r.name, ''), 'بدون اسم'), 'phone', r.phone,
    'joined', r.created_at, 'last_seen', r.last_seen, 'photo', r.photo_key is not null,
    'shops', c_shops, 'ads', c_ads, 'asks', c_asks, 'reviews', c_reviews,
    'rides', c_rides, 'regs', c_regs, 'reports', c_reports);
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.owner_reg_chats(p_token text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare pid uuid;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  if not mawzafin._is_owner(pid) then raise exception 'NOT_OWNER'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'person', t.person_id,
      'name', coalesce(p.name, 'مجهول'),
      'phone', coalesce((select r.phone from mawzafin.registrations r where r.person_id = t.person_id order by r.created_at desc limit 1), ''),
      'last', coalesce((select m.body from mawzafin.reg_messages m where m.person_id = t.person_id order by m.created_at desc limit 1), ''),
      'last_at', t.last_at,
      'unseen', (select count(*) from mawzafin.reg_messages m where m.person_id = t.person_id and not m.from_owner and not m.seen_by_owner)
    ) order by t.last_at desc)
    from mawzafin.reg_threads t left join mawzafin.people p on p.id = t.person_id), '[]'::jsonb);
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.owner_reg_send(p_token text, p_person uuid, p_body text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare pid uuid; v_body text; v_id text;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  if not mawzafin._is_owner(pid) then raise exception 'NOT_OWNER'; end if;
  v_body := btrim(coalesce(p_body, ''));
  if length(v_body) < 1 then raise exception 'EMPTY'; end if;
  if not exists (select 1 from mawzafin.people where id = p_person) then raise exception 'NOT_FOUND'; end if;
  v_id := 'rc-' || substr(md5(random()::text), 1, 10);
  insert into mawzafin.reg_messages (id, person_id, from_owner, body, seen_by_owner)
  values (v_id, p_person, true, left(v_body, 1000), true);
  insert into mawzafin.reg_threads (person_id, last_at) values (p_person, now())
  on conflict (person_id) do update set last_at = now();
  return jsonb_build_object('ok', true, 'id', v_id);
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.owner_reg_thread(p_token text, p_person uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare pid uuid;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  if not mawzafin._is_owner(pid) then raise exception 'NOT_OWNER'; end if;
  update mawzafin.reg_messages set seen_by_owner = true
   where person_id = p_person and not from_owner and not seen_by_owner;
  return jsonb_build_object('ok', true,
    'name', coalesce((select p.name from mawzafin.people p where p.id = p_person), 'مجهول'),
    'phone', coalesce((select r.phone from mawzafin.registrations r where r.person_id = p_person order by r.created_at desc limit 1), ''),
    'messages', coalesce((
      select jsonb_agg(jsonb_build_object('id', m.id, 'body', m.body, 'at', m.created_at, 'mine', m.from_owner) order by m.created_at)
        from mawzafin.reg_messages m where m.person_id = p_person), '[]'::jsonb));
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.owner_reply(p_token text, p_kind text, p_id text, p_body text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare pid uuid; v_owner boolean;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  select is_owner into v_owner from mawzafin.people where id = pid;
  if v_owner is not true then raise exception 'NOT_OWNER'; end if;
  if coalesce(trim(p_body), '') = '' then raise exception 'EMPTY_REPLY'; end if;
  if p_kind = 'suggestion' then
    update mawzafin.suggestions set reply = trim(p_body), replied_at = now() where id = p_id;
  elsif p_kind = 'complaint' then
    update mawzafin.complaints set reply = trim(p_body), replied_at = now(), status = 'done' where id = p_id;
  else
    raise exception 'BAD_KIND';
  end if;
  return jsonb_build_object('ok', true);
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.owner_support_photo(p_token text, p_person uuid, p_path text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin', 'public'
AS $function$
declare pid uuid; v_path text; v_id text;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  if not mawzafin._is_owner(pid) then raise exception 'NOT_OWNER'; end if;
  v_path := btrim(coalesce(p_path, ''));
  if length(v_path) < 8 or v_path not like 'support/%' then raise exception 'BAD_PATH'; end if;
  v_id := 'sup-' || substr(md5(random()::text), 1, 10);
  insert into mawzafin.support_messages (id, person_id, from_owner, body, photo_key, seen_by_person)
  values (v_id, p_person::uuid, true, '', left(v_path, 200), false);
  update mawzafin.support_threads set last_at = now() where person_id = p_person::uuid;
  return jsonb_build_object('ok', true, 'id', v_id);
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.owner_support_reply(p_token text, p_person text, p_body text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare pid uuid; v_body text;
begin
  pid := mawzafin._pid(p_token); if pid is null then raise exception 'NO_SESSION'; end if;
  if not mawzafin._is_owner(pid) then raise exception 'NOT_OWNER'; end if;
  v_body := left(btrim(coalesce(p_body, '')), 1000);
  if length(v_body) < 1 then raise exception 'EMPTY'; end if;
  insert into mawzafin.support_messages (person_id, from_owner, body, seen_by_person) values (p_person::uuid, true, v_body, false);
  update mawzafin.support_threads set last_at = now() where person_id = p_person::uuid;
  return jsonb_build_object('ok', true);
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.owner_support_thread(p_token text, p_person uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin', 'public'
AS $function$
declare pid uuid; v_person uuid; v_name text;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  if not mawzafin._is_owner(pid) then raise exception 'NOT_OWNER'; end if;
  v_person := p_person::uuid;
  select coalesce(nullif(btrim(name), ''), 'مجهول الهوية') into v_name from mawzafin.people where id = v_person;
  update mawzafin.support_messages set seen_by_owner = true where person_id = v_person and not from_owner;
  return jsonb_build_object('ok', true, 'name', coalesce(v_name, 'مجهول الهوية'), 'messages', coalesce((
    select jsonb_agg(jsonb_build_object('id', m.id, 'body', m.body, 'from_owner', m.from_owner, 'at', m.created_at,
      'photo', m.photo_key) order by m.created_at)
    from mawzafin.support_messages m where m.person_id = v_person), '[]'::jsonb));
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.owner_support_threads(p_token text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare pid uuid;
begin
  pid := mawzafin._pid(p_token); if pid is null then raise exception 'NO_SESSION'; end if;
  if not mawzafin._is_owner(pid) then raise exception 'NOT_OWNER'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'person', t.person_id::text,
      'name', coalesce(nullif(btrim(p.name), ''), 'مجهول الهوية'),
      'last', coalesce(m.body, ''),
      'at', coalesce(m.created_at, t.last_at),
      'unread', (select count(*) from mawzafin.support_messages u where u.person_id = t.person_id and not u.from_owner and not u.seen_by_owner)
    ) order by coalesce(m.created_at, t.last_at) desc)
    from mawzafin.support_threads t
    left join mawzafin.people p on p.id = t.person_id
    left join lateral (select body, created_at from mawzafin.support_messages
                       where person_id = t.person_id order by created_at desc limit 1) m on true
  ), '[]'::jsonb);
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.owner_thread(p_token text, p_kind text, p_id text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare pid uuid; v_admin boolean; v_out jsonb; v_req jsonb;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  v_admin := coalesce((select o.is_owner from mawzafin.people o where o.id = pid), false);
  if not v_admin then raise exception 'NOT_OWNER'; end if;
  if p_kind = 'shop' then
    select jsonb_agg(jsonb_build_object('id', m.id, 'name', case when m.from_owner then coalesce(s.name, 'المحل') else coalesce(pc.name, 'مجهول') end, 'mine', m.from_owner, 'person', case when m.from_owner then null::uuid else t.customer_id end, 'body', m.body, 'photo', m.photo, 'at', m.created_at) order by m.created_at) into v_out
    from mawzafin.shop_messages m join mawzafin.shop_threads t on t.id = m.thread_id join mawzafin.shops s on s.id = t.shop_id left join mawzafin.people pc on pc.id = t.customer_id
    where m.thread_id = p_id and m.deleted_at is null;
  elsif p_kind = 'dm' then
    select jsonb_agg(jsonb_build_object('id', m.id, 'name', coalesce(nullif(btrim(pm.name), ''), 'مجهول'), 'mine', m.from_person = pid, 'person', m.from_person, 'body', m.body, 'photo', null, 'at', m.created_at) order by m.created_at) into v_out
    from mawzafin.chat_dm_messages m left join mawzafin.people pm on pm.id = m.from_person
    where m.dm_id = p_id and m.deleted_at is null;
  elsif p_kind = 'ride' then
    select jsonb_agg(jsonb_build_object('id', m.id, 'name', coalesce(nullif(btrim(pm.name), ''), coalesce(m.author, 'مجهول')), 'mine', m.person_id = pid, 'person', m.person_id, 'body', m.body, 'photo', null, 'at', m.created_at) order by m.created_at) into v_out
    from mawzafin.ride_messages m left join mawzafin.people pm on pm.id = m.person_id
    where m.ride_id = p_id and m.deleted_at is null;
  elsif p_kind = 'reg' then
    select jsonb_agg(jsonb_build_object('id', m.id, 'name', case when m.from_owner then 'أنت' else coalesce(pm.name, 'مجهول') end, 'mine', m.from_owner, 'person', m.person_id, 'body', m.body, 'photo', null, 'at', m.created_at) order by m.created_at) into v_out
    from mawzafin.reg_messages m left join mawzafin.people pm on pm.id = m.person_id
    where m.person_id::text = p_id;
  elsif p_kind = 'support' then
    select jsonb_agg(jsonb_build_object('id', m.id, 'name', case when m.from_owner then 'أنت' else coalesce(pm.name, 'مجهول') end, 'mine', m.from_owner, 'person', m.person_id, 'body', m.body, 'photo', m.photo_key, 'at', m.created_at) order by m.created_at) into v_out
    from mawzafin.support_messages m left join mawzafin.people pm on pm.id = m.person_id
    where m.person_id::text = p_id;
  elsif p_kind = 'ask' then
    select jsonb_build_object('id', 'req-' || x.id, 'name', coalesce(nullif(btrim(x.who), ''), 'مجهول'), 'mine', false, 'person', x.person_id, 'body', 'الطلب: ' || coalesce(x.body, ''), 'photo', null, 'at', x.created_at) into v_req
    from (
      select q.id, q.person_id, q.body, q.created_at, (select p.name from mawzafin.people p where p.id = q.person_id) as who from mawzafin.driver_requests q
      union all
      select a.id, a.person_id, a.body, a.created_at, (select p.name from mawzafin.people p where p.id = a.person_id) from mawzafin.market_asks a
      union all
      select r.id, r.person_id, r.body, r.created_at, (select p.name from mawzafin.people p where p.id = r.person_id) from mawzafin.requests r
    ) x where x.id = p_id;
    select coalesce(jsonb_agg(jsonb_build_object('id', m.id::text, 'name', case when m.from_owner then 'أنت' else coalesce(pm.name, 'مجهول') end, 'mine', m.from_owner, 'person', coalesce(d.person_id, q.person_id), 'body', m.body, 'photo', null, 'at', m.created_at) order by m.created_at), '[]'::jsonb) into v_out
    from mawzafin.ask_messages m left join mawzafin.driver_requests d on d.id = m.request_id left join mawzafin.requests q on q.id = m.request_id left join mawzafin.people pm on pm.id = coalesce(d.person_id, q.person_id)
    where m.request_id = p_id and m.deleted_at is null;
    if v_req is not null then v_out := jsonb_build_array(v_req) || coalesce(v_out, '[]'::jsonb); end if;
  else
    raise exception 'BAD_KIND';
  end if;
  return coalesce(v_out, '[]'::jsonb);
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.owner_threads(p_token text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare pid uuid; v_admin boolean; v_owner uuid;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  v_admin := coalesce((select o.is_owner from mawzafin.people o where o.id = pid), false);
  if not v_admin then raise exception 'NOT_OWNER'; end if;
  select o.id into v_owner from mawzafin.people o where o.is_owner limit 1;
  return coalesce((
    select jsonb_agg(jsonb_build_object('kind', kind, 'id', id, 'title', title, 'party', party, 'person', person, 'last', last, 'at', at) order by at desc)
    from (
      select distinct on (pair_key) kind, id, title, party, person, last, at, pair_key
      from (
        select 'shop'::text as kind, t.id as id, 'العميل: ' || coalesce(nullif(btrim(pc.name), ''), 'مجهول') as title, s.name as party, t.customer_id as person, coalesce(m.body, '') as last, m.created_at as at,
               case when s.created_by is null then 'shop:' || t.id else 'p:' || least(t.customer_id, s.created_by)::text || ':' || greatest(t.customer_id, s.created_by)::text end as pair_key
        from mawzafin.shop_threads t join mawzafin.shops s on s.id = t.shop_id left join mawzafin.people pc on pc.id = t.customer_id
        join lateral (select body, created_at from mawzafin.shop_messages where thread_id = t.id and deleted_at is null order by created_at desc limit 1) m on true
        union all
        select 'dm', d.id, 'دردشة خاصة', coalesce(nullif(btrim(case when d.a = v_owner then pb.name else pa.name end), ''), 'مجهول'), case when d.a = v_owner then d.b else d.a end, coalesce(m.body, ''), m.created_at,
               'p:' || least(d.a, d.b)::text || ':' || greatest(d.a, d.b)::text
        from mawzafin.chat_dms d left join mawzafin.people pa on pa.id = d.a left join mawzafin.people pb on pb.id = d.b
        join lateral (select body, created_at from mawzafin.chat_dm_messages where dm_id = d.id and deleted_at is null order by created_at desc limit 1) m on true
        union all
        select 'ride', r.id, 'الرحلة', 'مشوار ' || r.kind || ' من ' || r.from_place || ' لـ ' || r.to_place, null::uuid, coalesce(m.body, ''), m.created_at, 'ride:' || r.id
        from mawzafin.rides r join lateral (select body, created_at from mawzafin.ride_messages where ride_id = r.id and deleted_at is null order by created_at desc limit 1) m on true
        union all
        select 'reg', t.person_id::text, 'طلب', coalesce(nullif(btrim(p.name), ''), 'مجهول'), t.person_id, coalesce(m.body, ''), m.created_at, 'p:' || least(t.person_id, v_owner)::text || ':' || greatest(t.person_id, v_owner)::text
        from mawzafin.reg_threads t left join mawzafin.people p on p.id = t.person_id join lateral (select body, created_at from mawzafin.reg_messages where person_id = t.person_id order by created_at desc limit 1) m on true
        union all
        select 'support', t.person_id::text, 'الدعم', coalesce(nullif(btrim(p.name), ''), 'مجهول'), t.person_id, coalesce(m.body, ''), m.created_at, 'p:' || least(t.person_id, v_owner)::text || ':' || greatest(t.person_id, v_owner)::text
        from mawzafin.support_threads t left join mawzafin.people p on p.id = t.person_id join lateral (select body, created_at from mawzafin.support_messages where person_id = t.person_id order by created_at desc limit 1) m on true
        union all
        select 'ask', x.id, 'طلب: ' || left(coalesce(x.body, ''), 60), coalesce(nullif(btrim(case when x.person_id = v_owner then x.peer_name else x.who end), ''), 'مجهول'), case when x.person_id = v_owner then x.peer else x.person_id end, coalesce(m.body, 'الطلب: ' || left(coalesce(x.body, ''), 120)), coalesce(m.created_at, x.created_at), 'p:' || least(x.person_id, x.peer)::text || ':' || greatest(x.person_id, x.peer)::text
        from (
          select q.id, q.person_id, q.body, q.created_at, coalesce((select r.person_id from mawzafin.registrations r where r.id = q.registration_id), v_owner) as peer,
                 (select p.name from mawzafin.people p where p.id = q.person_id) as who,
                 (select p.name from mawzafin.people p where p.id = (select r.person_id from mawzafin.registrations r where r.id = q.registration_id)) as peer_name
          from mawzafin.driver_requests q
          union all
          select a.id, a.person_id, a.body, a.created_at, coalesce((select m2.person_id from mawzafin.market_ads m2 where m2.id = a.ad_id), v_owner),
                 (select p.name from mawzafin.people p where p.id = a.person_id),
                 (select p.name from mawzafin.people p where p.id = (select m2.person_id from mawzafin.market_ads m2 where m2.id = a.ad_id))
          from mawzafin.market_asks a
        ) x left join lateral (select body, created_at from mawzafin.ask_messages where request_id = x.id and deleted_at is null order by created_at desc limit 1) m on true
      ) cand order by pair_key, at desc
    ) dedup where pair_key <> 'p:' || v_owner::text || ':' || v_owner::text
  ), '[]'::jsonb);
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.people_audit(p_code text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare v_ok boolean;
begin
  select exists(select 1 from mawzafin.settings where key = 'owner_code' and value = encode(extensions.digest(p_code, 'sha256'), 'hex')) into v_ok;
  if not v_ok then raise exception 'BAD_CODE'; end if;
  return jsonb_build_object(
    'count', (select count(*) from mawzafin.people),
    'people', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', p.id, 'name', p.name, 'owner', p.is_owner, 'created_at', p.created_at,
        'origin', (select jsonb_build_object('at', l.at, 'outcome', l.outcome, 'ip', l.ip, 'ua', left(coalesce(l.ua,''), 70))
                   from mawzafin.sign_in_log l where l.token_hash = p.token_hash order by l.at desc limit 1)
      ) order by p.created_at)
      from mawzafin.people p), '[]'::jsonb));
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.person_phone_set(p_token text, p_phone text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin', 'extensions'
AS $function$
declare pid uuid; v_phone text;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  v_phone := mawzafin.phone_norm(p_phone);
  if v_phone is null then raise exception 'BAD_PHONE'; end if;
  update mawzafin.people set phone = v_phone, last_seen = now() where id = pid;
  return jsonb_build_object('ok', true, 'phone', v_phone);
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.phone_norm(p text)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
AS $function$
  with d as (select regexp_replace(translate(coalesce(p,''), '٠١٢٣٤٥٦٧٨٩', '0123456789'), '\D', '', 'g') as s)
  select case
    when length(s) = 12 and left(s, 2) = '20' then '0' || right(s, 10)
    when length(s) = 14 and left(s, 4) = '0020' then '0' || right(s, 10)
    when length(s) = 11 then s
    when length(s) = 10 then '0' || s
    else null end
  from d
  where (case when length(s) = 12 and left(s,2)='20' then '0'||right(s,10)
              when length(s) = 14 and left(s,4)='0020' then '0'||right(s,10)
              when length(s) = 11 then s
              when length(s) = 10 then '0'||s else null end) ~ '^01[0125][0-9]{8}$';
$function$
;

CREATE OR REPLACE FUNCTION mawzafin.prices_put(p_code text, p_rows jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin', 'public'
AS $function$
declare n int := 0; r jsonb;
begin
  if p_code is distinct from 'mawz-540561' then raise exception 'DENIED'; end if;
  for r in select * from jsonb_array_elements(p_rows) loop
    insert into mawzafin.daily_prices (key, section, label_ar, unit_ar, min_value, max_value, single_value,
      source_name, source_url, source_updated_at, fetched_at, sort_order)
    values (r->>'key', r->>'section', r->>'label_ar', r->>'unit_ar',
      nullif(r->>'min_value','')::numeric, nullif(r->>'max_value','')::numeric, nullif(r->>'single_value','')::numeric,
      r->>'source_name', r->>'source_url', (r->>'source_updated_at')::timestamptz, now(), coalesce((r->>'sort_order')::int,0))
    on conflict (key) do update set
      section = excluded.section, label_ar = excluded.label_ar, unit_ar = excluded.unit_ar,
      min_value = excluded.min_value, max_value = excluded.max_value, single_value = excluded.single_value,
      source_name = excluded.source_name, source_url = excluded.source_url,
      source_updated_at = excluded.source_updated_at, fetched_at = now(), sort_order = excluded.sort_order;
    n := n + 1;
  end loop;
  return jsonb_build_object('ok', true, 'rows', n);
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.profile_photo(p_token text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare pid uuid; v text;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  select photo_key into v from mawzafin.people where id = pid;
  return jsonb_build_object('photo', v);
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.profile_photo_clear(p_token text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare pid uuid;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  update mawzafin.people set photo_key = null where id = pid;
  return jsonb_build_object('ok', true);
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.profile_photo_set(p_token text, p_path text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare pid uuid; v text;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  v := btrim(coalesce(p_path, ''));
  if v not like 'avatars/%' or length(v) > 200 then raise exception 'BAD_PATH'; end if;
  update mawzafin.people set photo_key = v where id = pid;
  return jsonb_build_object('ok', true, 'photo', v);
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.push_debug(p_key text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare out jsonb;
begin
  if p_key <> 'YOUR-DEBUG-KEY' then return jsonb_build_object('ok', false); end if;
  select jsonb_build_object(
    'ok', true,
    'log', coalesce((select jsonb_agg(jsonb_build_object(
        'at', to_char(l.at at time zone 'Africa/Cairo', 'HH24:MI:SS'),
        'kind', l.kind, 'detail', l.detail, 'person', l.person_id,
        'name', (select p.name from mawzafin.people p where p.id = l.person_id)))
      from (select * from mawzafin.push_log order by id desc limit 20) l), '[]'::jsonb),
    'tokens', coalesce((select jsonb_agg(jsonb_build_object(
        'person', t.person_id, 'head', left(t.fcm_token, 16), 'len', length(t.fcm_token),
        'saved', to_char(t.updated_at at time zone 'Africa/Cairo', 'HH24:MI:SS'),
        'name', (select p.name from mawzafin.people p where p.id = t.person_id)))
      from mawzafin.push_tokens t), '[]'::jsonb)
  ) into out;
  return out;
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.push_note(p_token text, p_note text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare pid uuid; v text;
begin
  pid := mawzafin._pid(p_token);
  v := coalesce(p_note, '');
  insert into mawzafin.push_log (person_id, kind, detail)
    values (pid, split_part(v, '|', 1), left(v, 300));
  return jsonb_build_object('ok', true);
exception when others then
  return jsonb_build_object('ok', false);
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.push_on_ask()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare v_tokens text[]; v_customer uuid; v_owner uuid; v_shop text; v_name text; v_admin uuid; v_label text;
begin
  select t.customer_id, s.created_by, s.id, s.name into v_customer, v_owner, v_shop, v_name
    from mawzafin.shop_threads t join mawzafin.shops s on s.id = t.shop_id where t.id = new.thread_id;
  if v_owner is null then return new; end if;
  v_label := case when coalesce(btrim(new.body), '') = '' then 'صورة' else left(new.body, 90) end;
  if new.from_owner then
    select array_agg(t.fcm_token) into v_tokens from mawzafin.push_tokens t where t.person_id = v_customer;
    perform mawzafin.push_send(v_tokens, 'رد من المحل على سؤالك', v_label, 'ask:' || new.thread_id);
  else
    select array_agg(t.fcm_token) into v_tokens from mawzafin.push_tokens t where t.person_id = v_owner;
    perform mawzafin.push_send(v_tokens, 'سؤال جديد على محلك: ' || coalesce(v_name, ''), v_label, 'ask:' || new.thread_id);
    v_admin := (select o.id from mawzafin.people o where o.is_owner limit 1);
    if v_admin is not null and v_admin <> v_owner and v_admin <> v_customer then
      select array_agg(t.fcm_token) into v_tokens from mawzafin.push_tokens t where t.person_id = v_admin;
      perform mawzafin.push_send(v_tokens, 'رسالة لمحل ' || coalesce(v_name, ''), v_label, 'askadmin:' || new.thread_id);
    end if;
  end if;
  return new;
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.push_on_ask_message()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare v_tokens text[]; v_person uuid; v_name text; v_owner_tokens text[];
begin
  select r.person_id into v_person from mawzafin.driver_requests r where r.id = new.request_id;
  if v_person is null then return new; end if;
  if new.from_owner then
    select array_agg(distinct t.fcm_token) into v_tokens from mawzafin.push_tokens t where t.person_id = v_person;
    perform mawzafin.push_send(v_tokens, 'رد على طلبك', left(new.body, 90), 'asks');
  else
    select coalesce(p.name, 'مستخدم') into v_name from mawzafin.people p where p.id = v_person;
    select array_agg(distinct t.fcm_token) into v_owner_tokens
    from mawzafin.push_tokens t join mawzafin.people p on p.id = t.person_id
    where mawzafin._is_owner(p.id);
    perform mawzafin.push_send(v_owner_tokens, 'رسالة في صندوق الطلبات', v_name || ': ' || left(new.body, 80), 'asks');
  end if;
  return new;
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.push_on_chat()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare v_tokens text[]; v_skip boolean;
begin
  if coalesce(new.is_support, false) then return new; end if;
  -- رسايل المساعد الآلي مش خبر للمنطقة
  if exists (select 1 from mawzafin.people p where p.id = new.person_id and p.name = 'مساعد الموظفين' and p.token_hash is null) then
    return new;
  end if;
  -- حساب مش حقيقي (زاحف) أو من غير جلسة: مفيش إشعار
  select (p.token_hash is null) or exists (
      select 1 from mawzafin.sign_in_log s
      where s.token_hash = p.token_hash
        and (s.ip like '192.178.%' or s.ua ilike '%OnePlus8Pro%')
    ) into v_skip
  from mawzafin.people p where p.id = new.person_id;
  if coalesce(v_skip, true) then return new; end if;
  select array_agg(distinct t.fcm_token) into v_tokens
  from mawzafin.push_tokens t join mawzafin.people p on p.id = t.person_id
  where t.person_id is distinct from new.person_id and p.last_seen > now() - interval '30 days';
  perform mawzafin.push_send(v_tokens, 'رسالة جديدة في دردشة منطقتنا', left(new.body, 90), 'chat');
  return new;
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.push_on_offer()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare v_tokens text[]; v_shop text; v_owner uuid; v_fresh int;
begin
  if new.active is not true then return new; end if;

  insert into mawzafin.push_sent (kind, ref) values ('offer', new.id) on conflict do nothing;
  get diagnostics v_fresh = row_count;
  if v_fresh = 0 then return new; end if;

  select s.name, s.created_by into v_shop, v_owner from mawzafin.shops s where s.id = new.shop_id;

  select array_agg(t.fcm_token) into v_tokens
    from mawzafin.push_tokens t
    join mawzafin.people p on p.id = t.person_id
   where p.last_seen > now() - interval '30 days'
     and (v_owner is null or t.person_id <> v_owner);

  perform mawzafin.push_send(
    v_tokens,
    'عرض جديد في ' || coalesce(v_shop, 'منطقتنا'),
    left(coalesce(new.title, ''), 90),
    'shop:' || new.shop_id);

  return new;
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.push_on_review()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare v_tokens text[]; v_owner uuid; v_name text;
begin
  select s.created_by, s.name into v_owner, v_name from mawzafin.shops s where s.id = new.shop_id;
  if v_owner is null or v_owner = new.person_id then return new; end if;
  select array_agg(t.fcm_token) into v_tokens from mawzafin.push_tokens t where t.person_id = v_owner;
  perform mawzafin.push_send(v_tokens, 'تقييم جديد على محلك: ' || coalesce(v_name, ''), left(coalesce(new.body, ''), 90), 'shop:' || new.shop_id);
  return new;
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.push_on_review_reply()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare v_tokens text[];
begin
  if new.reply is null or new.reply = '' then return new; end if;
  if tg_op = 'UPDATE' and new.reply is not distinct from old.reply then return new; end if;
  if new.person_id is null then return new; end if;
  select array_agg(t.fcm_token) into v_tokens from mawzafin.push_tokens t where t.person_id = new.person_id;
  perform mawzafin.push_send(v_tokens, 'رد جديد على تقييمك', left(new.reply, 90), 'shop:' || new.shop_id);
  return new;
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.push_on_ride()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare v_tokens text[]; v_want text;
begin
  if new.status <> 'open' then return new; end if;
  v_want := mawzafin.ride_vehicle(new.kind);

  select array_agg(distinct t.fcm_token) into v_tokens
    from mawzafin.drivers d
    join mawzafin.push_tokens t on t.person_id = d.person_id
   where t.person_id is distinct from new.created_by
     and (v_want is null or d.vehicle = v_want);

  -- nobody of that type is on right now: the request still reaches every driver
  if v_tokens is null and v_want is not null then
    select array_agg(distinct t.fcm_token) into v_tokens
      from mawzafin.drivers d
      join mawzafin.push_tokens t on t.person_id = d.person_id
     where t.person_id is distinct from new.created_by;
  end if;

  perform mawzafin.push_send(
    v_tokens,
    'طلب مشوار جديد: ' || coalesce(new.kind, '') || ' من ' || coalesce(new.from_place, '') || ' لـ ' || coalesce(new.to_place, ''),
    'افتح التطبيق تشوف الطلب وتستلمه',
    'chat');
  return new;
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.push_on_ride_message()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare v_tokens text[];
begin
  select array_agg(distinct t.fcm_token) into v_tokens
    from mawzafin.push_tokens t
   where t.person_id in (
     select r.created_by from mawzafin.rides r where r.id = new.ride_id
     union select r.driver_id from mawzafin.rides r where r.id = new.ride_id and r.driver_id is not null
     union select m.person_id from mawzafin.ride_members m where m.ride_id = new.ride_id and m.person_id is not null)
     and t.person_id is distinct from new.person_id;
  perform mawzafin.push_send(v_tokens, 'رسالة جديدة في شات المشوار', left(new.body, 90), 'ride:' || new.ride_id);
  return new;
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.push_register(p_token text, p_fcm text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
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
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.push_send(p_tokens text[], p_title text, p_body text, p_route text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
begin
  if p_tokens is null or array_length(p_tokens, 1) is null then return; end if;
  perform net.http_post(
    url := 'https://umzqomxicvgaztnfdnqv.supabase.co/functions/v1/push-send',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer YOUR-PUBLISHABLE-KEY',
      'x-push-secret', 'f3005168b1a7abc4ebd58c886b5d6582b6354bc69a114cec'),
    body := jsonb_build_object('tokens', to_jsonb(p_tokens), 'title', p_title, 'body', p_body, 'route', p_route),
    timeout_milliseconds := 5000);
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.push_targets(p_kind text, p_ref text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare out jsonb;
begin
  if p_kind = 'chat' then
    select coalesce(jsonb_agg(jsonb_build_object('person', p.id, 'token', t.fcm_token)), '[]'::jsonb) into out
    from mawzafin.people p join mawzafin.push_tokens t on t.person_id = p.id
    where p.last_seen > now() - interval '30 days';
    return out;
  end if;
  if p_kind = 'owner' then
    select coalesce(jsonb_agg(jsonb_build_object('person', p.id, 'token', t.fcm_token)), '[]'::jsonb) into out
    from mawzafin.people p join mawzafin.push_tokens t on t.person_id = p.id
    where mawzafin._is_owner(p.id);
    return out;
  end if;
  return '[]'::jsonb;
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.push_test(p_key text, p_person uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare v_tokens text[]; v_head text;
begin
  if p_key <> 'YOUR-DEBUG-KEY' then return jsonb_build_object('ok', false); end if;
  select array_agg(t.fcm_token), min(left(t.fcm_token, 16)) into v_tokens, v_head
    from mawzafin.push_tokens t
   where p_person is null or t.person_id = p_person;
  perform mawzafin.push_send(v_tokens, 'إشعار تجريبي من الموظفين', 'لو شفت ده يبقى الإشعارات شغالة', 'chat');
  return jsonb_build_object('ok', true, 'tokens', coalesce(array_length(v_tokens, 1), 0), 'head', v_head);
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.reg_add(p_token text, p_kind text, p_name text, p_phone text, p_data jsonb DEFAULT '{}'::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare pid uuid; v_kind text; v_name text; v_phone text; v_id text; v_data jsonb; v_recent int;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  v_kind := btrim(coalesce(p_kind, ''));
  if v_kind not in ('driver','teacher','seek','sell','buy') then raise exception 'BAD_KIND'; end if;
  v_name := left(btrim(coalesce(p_name, '')), 80);
  v_phone := left(btrim(coalesce(p_phone, '')), 30);
  if length(v_name) < 2 then raise exception 'BAD_NAME'; end if;
  if length(regexp_replace(v_phone, '[^0-9]', '', 'g')) < 8 then raise exception 'BAD_PHONE'; end if;
  v_data := coalesce(p_data, '{}'::jsonb);
  if jsonb_typeof(v_data) <> 'object' then v_data := '{}'::jsonb; end if;
  if length(v_data::text) > 4000 then raise exception 'TOO_LONG'; end if;
  select count(*) into v_recent from mawzafin.registrations
    where person_id = pid and kind = v_kind and created_at > now() - interval '24 hours';
  if v_recent >= 5 then raise exception 'TOO_MANY'; end if;
  v_id := 'rg_' || replace(gen_random_uuid()::text, '-', '');
  insert into mawzafin.registrations (id, person_id, kind, name, phone, data)
  values (v_id, pid, v_kind, v_name, v_phone, v_data);
  return jsonb_build_object('ok', true, 'id', v_id);
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.reg_ask(p_token text, p_registration_id text, p_body text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare pid uuid; v_body text; v_id text; v_recent int; v_owner uuid; v_dm text;
begin
  pid := mawzafin._pid(p_token); if pid is null then raise exception 'NO_SESSION'; end if;
  select r.person_id into v_owner from mawzafin.registrations r where r.id = p_registration_id;
  if v_owner is null then raise exception 'NOT_FOUND'; end if;
  if v_owner = pid then raise exception 'SELF'; end if;
  v_body := left(btrim(coalesce(p_body, '')), 1000);
  if length(v_body) < 2 then raise exception 'BAD_REQUEST'; end if;
  select count(*) into v_recent from mawzafin.driver_requests where person_id = pid and created_at > now() - interval '1 hour';
  if v_recent >= 10 then raise exception 'TOO_MANY'; end if;
  v_id := 'dr_' || replace(gen_random_uuid()::text, '-', '');
  insert into mawzafin.driver_requests (id, registration_id, person_id, body) values (v_id, p_registration_id, pid, v_body);
  v_dm := mawzafin._dm_make(pid, v_owner);
  return jsonb_build_object('ok', true, 'id', v_id, 'dm', v_dm);
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.reg_available(p_token text, p_available boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare pid uuid;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  update mawzafin.registrations set available = coalesce(p_available, true)
   where person_id = pid and kind = 'driver';
  if not found then raise exception 'NOT_FOUND'; end if;
  return jsonb_build_object('ok', true);
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.reg_chat_badge(p_token text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare pid uuid; v_new int;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  select count(*) into v_new from mawzafin.reg_messages
   where person_id = pid and from_owner and not seen_by_person;
  return jsonb_build_object('new', v_new);
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.reg_chat_send(p_token text, p_body text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare pid uuid; v_body text; v_id text;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  v_body := btrim(coalesce(p_body, ''));
  if length(v_body) < 2 then raise exception 'EMPTY'; end if;
  v_id := 'rc-' || substr(md5(random()::text), 1, 10);
  insert into mawzafin.reg_messages (id, person_id, from_owner, body)
  values (v_id, pid, false, left(v_body, 1000));
  insert into mawzafin.reg_threads (person_id, last_at) values (pid, now())
  on conflict (person_id) do update set last_at = now();
  return jsonb_build_object('ok', true, 'id', v_id);
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.reg_chat_thread(p_token text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare pid uuid;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  update mawzafin.reg_messages set seen_by_person = true
   where person_id = pid and from_owner and not seen_by_person;
  return jsonb_build_object('ok', true, 'messages', coalesce((
    select jsonb_agg(jsonb_build_object('id', m.id, 'body', m.body, 'at', m.created_at, 'mine', not m.from_owner) order by m.created_at)
      from mawzafin.reg_messages m where m.person_id = pid), '[]'::jsonb));
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.reg_delete(p_token text, p_message_id text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare pid uuid; v_owner boolean; v_from uuid; v_from_owner boolean;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  v_owner := coalesce((select o.is_owner from mawzafin.people o where o.id = pid), false);
  select m.person_id, m.from_owner into v_from, v_from_owner from mawzafin.reg_messages m where m.id = p_message_id;
  if v_from is null then raise exception 'NOT_FOUND'; end if;
  if not v_owner and (v_from <> pid or v_from_owner) then raise exception 'NOT_YOURS'; end if;
  delete from mawzafin.reg_messages where id = p_message_id;
  return jsonb_build_object('ok', true, 'id', p_message_id);
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.reg_list(p_token text, p_kind text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare pid uuid; v_kind text;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  if not mawzafin._is_owner(pid) then raise exception 'NOT_OWNER'; end if;
  v_kind := btrim(coalesce(p_kind, ''));
  if v_kind not in ('driver','teacher','seek','sell','buy') then raise exception 'BAD_KIND'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', r.id, 'person', r.person_id, 'name', r.name, 'phone', r.phone, 'data', r.data, 'created_at', r.created_at) order by r.created_at desc)
    from mawzafin.registrations r where r.kind = v_kind), '[]'::jsonb);
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.reg_mine(p_token text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare pid uuid;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', r.id, 'kind', r.kind, 'name', r.name, 'phone', r.phone,
                                        'data', r.data, 'available', r.available, 'created_at', r.created_at)
                      order by r.created_at desc)
    from mawzafin.registrations r where r.person_id = pid
  ), '[]'::jsonb);
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.reg_public()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
begin
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', r.id, 'kind', r.kind, 'name', r.name, 'available', r.available,
      'data', r.data, 'created_at', r.created_at,
      'asks', (select count(*) from mawzafin.driver_requests d where d.registration_id = r.id)
    ) order by (select count(*) from mawzafin.driver_requests d where d.registration_id = r.id) desc, r.created_at desc)
    from mawzafin.registrations r), '[]'::jsonb);
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.reg_update(p_token text, p_id text, p_name text, p_phone text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare pid uuid; v_name text; v_phone text;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  v_name := left(btrim(coalesce(p_name, '')), 80);
  v_phone := left(btrim(coalesce(p_phone, '')), 30);
  if length(v_name) < 2 then raise exception 'BAD_NAME'; end if;
  if length(regexp_replace(v_phone, '[^0-9]', '', 'g')) < 8 then raise exception 'BAD_PHONE'; end if;
  update mawzafin.registrations set name = v_name, phone = v_phone
   where id = p_id and person_id = pid;
  if not found then raise exception 'NOT_FOUND'; end if;
  return jsonb_build_object('ok', true);
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.registered_people(p_token text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare pid uuid;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  if not coalesce((select o.is_owner from mawzafin.people o where o.id = pid), false) then
    raise exception 'NOT_OWNER';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('name', p.name, 'created_at', p.created_at) order by p.created_at desc)
    from mawzafin.people p), '[]'::jsonb);
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.remember_revoked_token()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
begin
  if old.token_hash is not null then
    insert into mawzafin.revoked_tokens (token_hash) values (old.token_hash) on conflict do nothing;
  end if;
  return old;
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.request_add(p_token text, p_body text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare pid uuid; v_id text; v_body text;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  if not mawzafin._is_owner(pid) then raise exception 'NOT_OWNER'; end if;
  v_body := btrim(coalesce(p_body, ''));
  if length(v_body) < 3 then raise exception 'BAD_REQUEST'; end if;
  if length(v_body) > 2000 then v_body := left(v_body, 2000); end if;
  v_id := 'rq_' || replace(gen_random_uuid()::text, '-', '');
  insert into mawzafin.requests (id, person_id, body) values (v_id, pid, v_body);
  return jsonb_build_object('ok', true, 'id', v_id, 'created_at', now());
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.request_ip()
 RETURNS text
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare v_headers jsonb; v_raw text; v_ip text;
begin
  begin
    v_headers := coalesce(nullif(current_setting('request.headers', true), '')::jsonb, '{}'::jsonb);
  exception when others then v_headers := '{}'::jsonb;
  end;
  v_raw := nullif(btrim(coalesce(v_headers->>'x-forwarded-for', v_headers->>'x-real-ip', '')), '');
  if v_raw is null then return null; end if;
  v_ip := btrim(regexp_replace(v_raw, '^.*,', ''));
  return nullif(v_ip, '');
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.request_mine(p_token text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare pid uuid;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  if not mawzafin._is_owner(pid) then raise exception 'NOT_OWNER'; end if;
  return jsonb_build_object('requests', coalesce((
    select jsonb_agg(jsonb_build_object('id', r.id, 'body', r.body, 'state', r.state, 'reply', r.reply,
      'replied_at', r.replied_at, 'created_at', r.created_at) order by r.created_at desc)
    from mawzafin.requests r where r.person_id = pid), '[]'::jsonb));
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.request_reply(p_code text, p_id text, p_reply text, p_state text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare v_ok boolean; v_state text;
begin
  select exists(select 1 from mawzafin.settings where key = 'owner_code' and value = encode(extensions.digest(p_code, 'sha256'), 'hex')) into v_ok;
  if not v_ok then raise exception 'BAD_CODE'; end if;
  v_state := case when p_state in ('new','doing','done') then p_state else 'done' end;
  update mawzafin.requests r
     set reply = nullif(btrim(coalesce(p_reply, '')), ''),
         replied_at = case when btrim(coalesce(p_reply, '')) = '' then r.replied_at else now() end,
         state = v_state
   where r.id = p_id;
  if not found then raise exception 'NO_REQUEST'; end if;
  return jsonb_build_object('ok', true);
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.request_reply_push()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare v_tokens text[];
begin
    if new.reply is null then return new; end if;
    if tg_op = 'UPDATE' and old.reply is not null then return new; end if;
    select array_agg(distinct t.fcm_token) into v_tokens
      from mawzafin.push_tokens t join mawzafin.people p on p.id = t.person_id
     where coalesce(p.is_owner, false);
    perform mawzafin.push_send(v_tokens, 'رد جديد على طلبك', left(new.reply, 90), 'requests');
    return new;
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.requests_relay(p_code text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare v_ok boolean; v_fail int;
begin
  select count(*) into v_fail from mawzafin.code_attempts where not ok and at > now() - interval '15 minutes';
  if v_fail >= 10 then raise exception 'TOO_MANY_ATTEMPTS'; end if;
  select exists(select 1 from mawzafin.settings where key = 'owner_code' and value = encode(extensions.digest(p_code, 'sha256'), 'hex')) into v_ok;
  insert into mawzafin.code_attempts(ok) values (v_ok);
  if not v_ok then return jsonb_build_object('ok', false); end if;
  return jsonb_build_object('ok', true, 'requests', coalesce((
    select jsonb_agg(jsonb_build_object('id', r.id, 'body', r.body, 'state', r.state, 'reply', r.reply,
      'replied_at', r.replied_at, 'created_at', r.created_at) order by r.created_at desc)
    from mawzafin.requests r), '[]'::jsonb));
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.reviews_stamp_reply()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
begin
  if new.reply is not null and new.reply is distinct from old.reply then
    new.replied_at := now();
  end if;
  return new;
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.ride_cancel(p_token text, p_ride_id text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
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
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.ride_delete(p_token text, p_message_id text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare pid uuid; v_owner boolean; v_from uuid;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  v_owner := coalesce((select o.is_owner from mawzafin.people o where o.id = pid), false);
  select m.person_id into v_from from mawzafin.ride_messages m where m.id = p_message_id;
  if v_from is null then raise exception 'NOT_FOUND'; end if;
  if not v_owner and v_from <> pid then raise exception 'NOT_YOURS'; end if;
  update mawzafin.ride_messages set deleted_at = now(), deleted_by = pid where id = p_message_id and deleted_at is null;
  if not found then raise exception 'NOT_FOUND'; end if;
  return jsonb_build_object('ok', true, 'id', p_message_id);
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.ride_done(p_token text, p_ride_id text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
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
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.ride_fare(p_token text, p_ride_id text, p_fare integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare pid uuid; v_driver uuid; v_status text;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  select driver_id, status into v_driver, v_status from mawzafin.rides where id = p_ride_id;
  if v_driver is null then raise exception 'NO_RIDE'; end if;
  if v_driver <> pid then raise exception 'NOT_DRIVER'; end if;
  if v_status <> 'taken' then raise exception 'NOT_TAKEN'; end if;
  if p_fare is null or p_fare < 1 or p_fare > 1000 then raise exception 'BAD_FARE'; end if;
  update mawzafin.rides set fare = p_fare where id = p_ride_id;
  return jsonb_build_object('ok', true, 'fare', p_fare);
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.ride_live(p_ride_id text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
  select exists (
    select 1 from mawzafin.rides d
     where d.id = p_ride_id
       and d.status in ('open', 'taken')
       and coalesce(case when d.status = 'taken' then d.taken_at end, d.created_at) > now() - mawzafin.ride_window()
  )
$function$
;

CREATE OR REPLACE FUNCTION mawzafin.ride_take(p_token text, p_ride_id text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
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
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.ride_vehicle(p_kind text)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
AS $function$
  select case
    when coalesce(p_kind, '') ~ '(توك|تكتك|تكاتك)' then 'tuktuk'
    when coalesce(p_kind, '') ~ '(تاكسي|تاكسى)' then 'taxi'
    when coalesce(p_kind, '') ~ '(عربي|عربية|عربيات|سيار|ملاكي)' then 'car'
    else null
  end
$function$
;

CREATE OR REPLACE FUNCTION mawzafin.ride_window()
 RETURNS interval
 LANGUAGE sql
 IMMUTABLE
AS $function$ select interval '30 minutes' $function$
;

CREATE OR REPLACE FUNCTION mawzafin.rides_expire()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare v int;
begin
  delete from mawzafin.rides d
   where coalesce(case when d.status = 'taken' then d.taken_at end, d.created_at) < now() - mawzafin.ride_window()
     and d.status in ('open', 'taken', 'done', 'cancelled', 'expired');
  get diagnostics v = row_count;
  return v;
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.rides_open(p_token text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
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
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.set_shop_place(p_token text, p_shop_id text, p_lat double precision, p_lon double precision)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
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
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.shop_photo_add(p_token text, p_shop_id text, p_kind text, p_path text, p_thumb_path text, p_width integer, p_height integer, p_bytes integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$ declare pid uuid; v_ok boolean; v_count int; v_id text; begin pid := mawzafin._pid(p_token); if pid is null then raise exception 'NO_SESSION'; end if; select (s.created_by = pid) into v_ok from mawzafin.shops s where s.id = p_shop_id; if v_ok is not true then raise exception 'NOT_YOUR_SHOP'; end if; if p_kind not in ('cover','menu') then raise exception 'BAD_KIND'; end if; if p_path is null or length(p_path) < 8 or position('..' in p_path) > 0 then raise exception 'BAD_PATH'; end if; if p_bytes is not null and p_bytes > 524288 then raise exception 'TOO_BIG'; end if; v_id := 'ph_' || replace(gen_random_uuid()::text, '-', ''); if p_kind = 'cover' then delete from mawzafin.shop_photos where shop_id = p_shop_id and kind = 'cover'; insert into mawzafin.shop_photos (id, shop_id, kind, path, thumb_path, width, height, bytes, position, created_by) values (v_id, p_shop_id, 'cover', p_path, p_thumb_path, p_width, p_height, p_bytes, 0, pid); else select count(*) into v_count from mawzafin.shop_photos where shop_id = p_shop_id and kind = 'menu'; if v_count >= 19 then raise exception 'PHOTO_LIMIT'; end if; insert into mawzafin.shop_photos (id, shop_id, kind, path, thumb_path, width, height, bytes, position, created_by) values (v_id, p_shop_id, 'menu', p_path, p_thumb_path, p_width, p_height, p_bytes, v_count, pid); end if; return jsonb_build_object('ok', true, 'id', v_id); end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.shop_photo_remove(p_token text, p_photo_id text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare pid uuid;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  delete from mawzafin.shop_photos p
   where p.id = p_photo_id
     and exists (select 1 from mawzafin.shops s where s.id = p.shop_id and s.created_by = pid);
  return jsonb_build_object('ok', true);
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.shop_photos()
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
  select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'shop_id', p.shop_id, 'kind', p.kind, 'path', p.path,
    'thumb', p.thumb_path, 'width', p.width, 'height', p.height, 'position', p.position)
    order by p.shop_id, case when p.kind = 'cover' then 0 else 1 end, p.position, p.created_at), '[]'::jsonb)
  from mawzafin.shop_photos p;
$function$
;

CREATE OR REPLACE FUNCTION mawzafin.shop_places()
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
  select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'lat', s.lat, 'lon', s.lon)), '[]'::jsonb)
  from mawzafin.shops s
  where s.lat is not null and s.lon is not null;
$function$
;

CREATE OR REPLACE FUNCTION mawzafin.sign_in(p_token text, p_name text, p_create boolean DEFAULT true, p_client text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin', 'extensions'
AS $function$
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
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.sign_in_v2(p_token text, p_name text, p_create boolean DEFAULT true, p_client text DEFAULT NULL::text, p_phone text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin', 'extensions'
AS $function$
declare v jsonb; v_phone text; pid uuid;
begin
  if p_phone is not null and btrim(p_phone) <> '' then
    v_phone := mawzafin.phone_norm(p_phone);
    if v_phone is null then raise exception 'BAD_PHONE'; end if;
  end if;
  v := mawzafin.sign_in(p_token, p_name, p_create, p_client);
  if coalesce((v->>'ok')::boolean, false) then
    pid := mawzafin._pid(p_token);
    if pid is not null and v_phone is not null then
      update mawzafin.people set phone = v_phone where id = pid;
    end if;
    v := v || jsonb_build_object('phone_missing', (select phone is null from mawzafin.people where id = pid));
  end if;
  return v;
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.support_ai_dispatch()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare v_url text; v_secret text; v_count int;
begin
    if new.from_owner then return new; end if;
    if length(coalesce(new.body, '')) < 2 then return new; end if;
    select count(*) into v_count from mawzafin.support_messages m where m.person_id = new.person_id;
    if v_count <= 1 then return new; end if;
    select url, secret into v_url, v_secret from mawzafin.support_ai_config where id = 1;
    if coalesce(v_url, '') = '' then return new; end if;
    perform net.http_post(
        url := v_url,
        headers := jsonb_build_object(
            'Content-Type', 'application/json',
            'Authorization', 'Bearer YOUR-PUBLISHABLE-KEY',
            'apikey', 'YOUR-PUBLISHABLE-KEY',
            'x-support-secret', coalesce(v_secret, '')),
        body := jsonb_build_object('support_message_id', new.id),
        timeout_milliseconds := 8000);
    return new;
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.support_bot_caption()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare v_count int; v_body text;
begin
    if new.from_owner then return new; end if;
    select count(*) into v_count from mawzafin.support_messages m where m.person_id = new.person_id and not m.from_owner;
    if v_count > 1 then return new; end if;
    if exists (select 1 from mawzafin.support_messages m where m.person_id = new.person_id and m.from_owner) then return new; end if;
    v_body := 'أهلاً بحضرتك، وصلتنا رسالتك.' || chr(10) || chr(10)
        || 'تطبيق «الموظفين» — دليل حي للمنطقة: محلات وعروض، مستعمل، سمسار، مدرسين، سواقين، ودردشة المنطقة.' || chr(10)
        || 'نزّل التطبيق: https://mawzafin.surge.sh/mawzafin.apk' || chr(10)
        || 'الموقع: https://mawzafin.surge.sh' || chr(10)
        || 'بوت التطبيق: https://t.me/Ahmed_Asfour_bot' || chr(10)
        || 'جروب الدعم: https://chat.whatsapp.com/KMvVCTMvrRC0e1L7FkNMRU';
    insert into mawzafin.support_messages (person_id, from_owner, body, seen_by_person, seen_by_owner)
    values (new.person_id, true, v_body, false, true);
    return new;
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.support_delete(p_token text, p_message_id text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare pid uuid; v_owner boolean; v_from uuid; v_from_owner boolean;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  v_owner := coalesce((select o.is_owner from mawzafin.people o where o.id = pid), false);
  select m.person_id, m.from_owner into v_from, v_from_owner from mawzafin.support_messages m where m.id = p_message_id;
  if v_from is null then raise exception 'NOT_FOUND'; end if;
  if not v_owner and (v_from <> pid or v_from_owner) then raise exception 'NOT_YOURS'; end if;
  delete from mawzafin.support_messages where id = p_message_id;
  return jsonb_build_object('ok', true, 'id', p_message_id);
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.support_inbox(p_code text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin', 'extensions'
AS $function$
declare v_ok boolean;
begin
  select exists(select 1 from mawzafin.settings where key = 'owner_code'
                and value = encode(extensions.digest(p_code, 'sha256'), 'hex')) into v_ok;
  if not v_ok then raise exception 'BAD_CODE'; end if;
  return jsonb_build_object('ok', true, 'threads', coalesce((
    select jsonb_agg(jsonb_build_object(
             'person_id', t.person_id,
             'name', coalesce(p.name, 'مجهول'),
             'last', (select left(m.body, 200) from mawzafin.support_messages m
                       where m.person_id = t.person_id order by m.created_at desc limit 1),
             'last_at', t.last_at,
             'from_owner', (select m.from_owner from mawzafin.support_messages m
                             where m.person_id = t.person_id order by m.created_at desc limit 1),
             'unread', (select count(*) from mawzafin.support_messages m
                         where m.person_id = t.person_id and not m.from_owner and not m.seen_by_owner))
           order by t.last_at desc)
      from mawzafin.support_threads t left join mawzafin.people p on p.id = t.person_id), '[]'::jsonb));
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.support_notify_owner()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare v_name text; v_tokens text[];
begin
    if new.from_owner then return new; end if;
    select coalesce(nullif(btrim(p.name), ''), 'مجهول') into v_name from mawzafin.people p where p.id = new.person_id;
    insert into mawzafin.tg_outbox (kind, section, title, poster, message)
    values ('support', 'الدعم', 'رسالة دعم جديدة', coalesce(v_name, 'مجهول'),
            'رسالة دعم جديدة من ' || coalesce(v_name, 'مجهول') || chr(10) || left(new.body, 600) || chr(10) || 'افتح التطبيق: كل المحادثات');
    select array_agg(distinct t.fcm_token) into v_tokens
      from mawzafin.push_tokens t join mawzafin.people p on p.id = t.person_id
     where coalesce(p.is_owner, false);
    perform mawzafin.push_send(v_tokens, 'رسالة دعم من ' || coalesce(v_name, 'مجهول'), left(new.body, 90), 'allchats');
    return new;
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.support_reply(p_code text, p_person uuid, p_body text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin', 'extensions'
AS $function$
declare v_ok boolean; v_body text; v_id text;
begin
  select exists(select 1 from mawzafin.settings where key = 'owner_code'
                and value = encode(extensions.digest(p_code, 'sha256'), 'hex')) into v_ok;
  if not v_ok then raise exception 'BAD_CODE'; end if;
  v_body := btrim(coalesce(p_body, ''));
  if length(v_body) < 2 then raise exception 'EMPTY'; end if;
  v_id := 'sup-' || substr(md5(random()::text), 1, 10);
  insert into mawzafin.support_messages (id, person_id, from_owner, body, seen_by_owner)
    values (v_id, p_person, true, left(v_body, 1000), true);
  update mawzafin.support_messages set seen_by_owner = true
   where person_id = p_person and not from_owner and not seen_by_owner;
  insert into mawzafin.support_threads (person_id, last_at) values (p_person, now())
    on conflict (person_id) do update set last_at = now();
  return jsonb_build_object('ok', true, 'id', v_id);
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.support_say(p_code text, p_body text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin', 'extensions'
AS $function$
declare v_ok boolean; v_body text; v_id text;
begin
  select exists(select 1 from mawzafin.settings where key = 'owner_code'
                and value = encode(extensions.digest(p_code, 'sha256'), 'hex')) into v_ok;
  if not v_ok then raise exception 'BAD_CODE'; end if;
  v_body := btrim(coalesce(p_body, ''));
  if length(v_body) < 2 then raise exception 'EMPTY'; end if;
  v_id := 'msg-' || substr(md5(random()::text), 1, 10);
  insert into mawzafin.chat_messages (id, person_id, author, body, is_support)
    values (v_id, null, 'الدعم', v_body, true);
  return jsonb_build_object('ok', true, 'id', v_id);
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.support_seen(p_code text, p_person uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin', 'extensions'
AS $function$
declare v_ok boolean;
begin
  select exists(select 1 from mawzafin.settings where key = 'owner_code'
                and value = encode(extensions.digest(p_code, 'sha256'), 'hex')) into v_ok;
  if not v_ok then raise exception 'BAD_CODE'; end if;
  update mawzafin.support_messages set seen_by_owner = true
   where person_id = p_person and not from_owner and not seen_by_owner;
  return jsonb_build_object('ok', true);
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.support_send(p_token text, p_body text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare pid uuid; v_body text; v_id text;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  v_body := btrim(coalesce(p_body, ''));
  if length(v_body) < 2 then raise exception 'EMPTY'; end if;
  v_id := 'sup-' || substr(md5(random()::text), 1, 10);
  insert into mawzafin.support_messages (id, person_id, from_owner, body)
    values (v_id, pid, false, left(v_body, 1000));
  insert into mawzafin.support_threads (person_id, last_at) values (pid, now())
    on conflict (person_id) do update set last_at = now();
  return jsonb_build_object('ok', true, 'id', v_id);
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.support_send_photo(p_token text, p_path text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin', 'public'
AS $function$
declare pid uuid; v_path text; v_id text;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  v_path := btrim(coalesce(p_path, ''));
  if length(v_path) < 8 or v_path not like 'support/%' then raise exception 'BAD_PATH'; end if;
  v_id := 'sup-' || substr(md5(random()::text), 1, 10);
  insert into mawzafin.support_messages (id, person_id, from_owner, body, photo_key)
  values (v_id, pid, false, '', left(v_path, 200));
  insert into mawzafin.support_threads (person_id, last_at) values (pid, now())
    on conflict (person_id) do update set last_at = now();
  return jsonb_build_object('ok', true, 'id', v_id);
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.support_thread(p_token text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin', 'public'
AS $function$
declare pid uuid;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  update mawzafin.support_messages set seen_by_person = true where person_id = pid and from_owner and not seen_by_person;
  return jsonb_build_object('ok', true, 'messages', coalesce((
    select jsonb_agg(jsonb_build_object('id', m.id, 'body', m.body, 'at', m.created_at, 'support', m.from_owner,
      'mine', not m.from_owner, 'photo', m.photo_key) order by m.created_at)
    from mawzafin.support_messages m where m.person_id = pid), '[]'::jsonb));
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.tap_live()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
begin
  insert into mawzafin.live_signal (table_name) values (tg_table_name);
  delete from mawzafin.live_signal
   where id <= (select max(s.id) - 100 from mawzafin.live_signal s);
  return null;
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.tg_config()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin', 'vault'
AS $function$
declare v_token text; v_chat text;
begin
  select decrypted_secret into v_token from vault.decrypted_secrets where name = 'TG_BOT_TOKEN' limit 1;
  select decrypted_secret into v_chat from vault.decrypted_secrets where name = 'TG_CHAT_ID' limit 1;
  return jsonb_build_object('token', v_token, 'chat', v_chat);
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.tg_flush(p_limit integer DEFAULT 5)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin', 'net'
AS $function$
declare cfg jsonb; v_token text; v_chat text; row_rec record; sent int := 0; waiting int := 0;
begin
  cfg := mawzafin.tg_config();
  v_token := cfg->>'token';
  v_chat := cfg->>'chat';
  for row_rec in
    select * from mawzafin.tg_outbox
     where status in ('pending', 'failed') and attempts < 5
     order by created_at
     limit greatest(1, least(p_limit, 25))
  loop
    if v_token is null or v_chat is null then
      update mawzafin.tg_outbox set status = 'waiting_config', attempts = attempts + 1, error = 'NO_CONFIG' where id = row_rec.id;
      waiting := waiting + 1;
    else
      begin
        perform net.http_post(
          url := 'https://api.telegram.org/bot' || v_token || '/sendMessage',
          body := jsonb_build_object('chat_id', v_chat, 'text', row_rec.message, 'disable_web_page_preview', false),
          headers := jsonb_build_object('Content-Type', 'application/json'),
          timeout_milliseconds := 8000
        );
        update mawzafin.tg_outbox set status = 'sent', attempts = attempts + 1, sent_at = now(), error = null where id = row_rec.id;
        sent := sent + 1;
      exception when others then
        update mawzafin.tg_outbox set status = 'failed', attempts = attempts + 1, error = left(sqlerrm, 200) where id = row_rec.id;
      end;
    end if;
  end loop;
  return jsonb_build_object('sent', sent, 'waiting', waiting, 'configured', (v_token is not null and v_chat is not null));
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.tg_log(p_token text, p_kind text, p_section text, p_title text, p_details text DEFAULT NULL::text, p_price text DEFAULT NULL::text, p_poster text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare pid uuid; v_name text; v_msg text;
begin
  if p_kind not in ('sell', 'buy', 'market') then raise exception 'BAD_KIND'; end if;
  if p_title is null or length(btrim(p_title)) < 1 then raise exception 'BAD_TITLE'; end if;
  pid := mawzafin._pid(p_token);
  if pid is not null then select coalesce(nullif(btrim(name), ''), 'مستخدم') into v_name from mawzafin.people where id = pid; end if;
  v_msg := 'أنا من تطبيق الموظفين' || chr(10)
        || 'القسم: ' || coalesce(p_section, '') || chr(10)
        || 'الإعلان: ' || btrim(p_title)
        || case when coalesce(btrim(p_details), '') <> '' then chr(10) || 'التفاصيل: ' || btrim(p_details) else '' end
        || case when coalesce(btrim(p_price), '') <> '' then chr(10) || 'السعر: ' || btrim(p_price) else '' end
        || case when coalesce(btrim(p_poster), '') <> '' then chr(10) || 'الناشر: ' || btrim(p_poster) else '' end
        || chr(10) || 'اللي داس: ' || coalesce(v_name, 'زائر')
        || chr(10) || 'الوقت: ' || to_char(now() at time zone 'Africa/Cairo', 'DD/MM HH24:MI');
  insert into mawzafin.tg_outbox (kind, section, title, details, price, poster, tapper, tapper_name, message)
  values (p_kind, coalesce(p_section, ''), btrim(p_title), p_details, p_price, p_poster, pid, v_name, v_msg);
  perform mawzafin.tg_flush(3);
  return jsonb_build_object('ok', true);
end $function$
;

CREATE OR REPLACE FUNCTION mawzafin.write_rows(p_token text, p_table text, p_rows jsonb, p_mode text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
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
end $function$
;

-- ============ CRON ============
select cron.schedule('chat-ai-retry', '*/2 * * * *', 'select mawzafin.chat_ai_retry();');
select cron.schedule('mawzafin-rides-expire', '* * * * *', 'select mawzafin.rides_expire();');
select cron.schedule('mawzafin-signin-log-30d', '15 3 * * *', 'delete from mawzafin.sign_in_log where at < now() - interval ''30 days''');
select cron.schedule('mawzafin-tg-flush', '* * * * *', 'select mawzafin.tg_flush(10);');

-- ============ صاحب المحل يدير عروضه بنفسه (2026-12-24) ============
-- عمود ملكية للمحل: المحل بيبقى تابع لحساب واحد، وده اللي بيسمح له يكتب عروضه.
-- ملاحظة: جسم write_rows وapp_state_impl في اللايف اتظبط كمان (مش مكرر هنا بالكامل):
--   write_rows: كل شروط المحل بقت (created_by = pid or owner_person = pid) — للعروض (إضافة/تعديل/مسح) وبيانات المحل.
--   app_state_impl: 'mine' للشغل بقت (created_by = pid or owner_person = pid)، واتضاف 'owner_taken'.
alter table mawzafin.shops add column if not exists owner_person uuid references mawzafin.people(id) on delete set null;
create index if not exists shops_owner_person_idx on mawzafin.shops (owner_person);

CREATE OR REPLACE FUNCTION mawzafin.shop_claim(p_token text, p_shop_id text)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'mawzafin'
AS $function$
declare pid uuid; v_owner_person uuid; v_admin boolean;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  select s.owner_person into v_owner_person from mawzafin.shops s where s.id = p_shop_id;
  if not found then raise exception 'NO_SHOP'; end if;
  v_admin := coalesce((select p.is_owner from mawzafin.people p where p.id = pid), false);
  if v_owner_person is not null and v_owner_person <> pid and not v_admin then raise exception 'SHOP_TAKEN'; end if;
  update mawzafin.shops set owner_person = pid, updated_at = now() where id = p_shop_id;
  return jsonb_build_object('ok', true, 'shop_id', p_shop_id);
end $function$;

CREATE OR REPLACE FUNCTION mawzafin.shop_release(p_token text, p_shop_id text)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'mawzafin'
AS $function$
declare pid uuid; v_admin boolean;
begin
  pid := mawzafin._pid(p_token);
  if pid is null then raise exception 'NO_SESSION'; end if;
  v_admin := coalesce((select p.is_owner from mawzafin.people p where p.id = pid), false);
  update mawzafin.shops set owner_person = null, updated_at = now()
   where id = p_shop_id and (owner_person = pid or v_admin);
  return jsonb_build_object('ok', true);
end $function$;

CREATE OR REPLACE FUNCTION mawzafin.shop_set_owner(p_code text, p_shop_id text, p_person uuid)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'mawzafin', 'extensions'
AS $function$
begin
  if not mawzafin.ops_ok(p_code) then raise exception 'BAD_CODE'; end if;
  update mawzafin.shops set owner_person = p_person, updated_at = now() where id = p_shop_id;
  return jsonb_build_object('ok', true, 'shop_id', p_shop_id, 'owner_person', p_person);
end $function$;

grant execute on function mawzafin.shop_claim(text, text) to anon, authenticated, service_role;
grant execute on function mawzafin.shop_release(text, text) to anon, authenticated, service_role;
grant execute on function mawzafin.shop_set_owner(text, text, uuid) to anon, authenticated, service_role;
