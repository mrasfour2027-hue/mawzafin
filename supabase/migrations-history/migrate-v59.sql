-- v59: التطبيق بيتحرك لوحده — كل تغيير على السيرفر بيوصل لكل الأجهزة المفتوحة.
-- بنبعت إشارة صغيرة (اسم الجدول اللي اتغيّر) بدل ما نفتح الجداول للقراءة العامة.

create table if not exists mawzafin.live_signal (
  id bigserial primary key,
  at timestamptz not null default now(),
  table_name text
);

alter table mawzafin.live_signal enable row level security;
drop policy if exists live_signal_read on mawzafin.live_signal;
create policy live_signal_read on mawzafin.live_signal for select to anon, authenticated using (true);
grant select on mawzafin.live_signal to anon, authenticated;
grant usage, select on sequence mawzafin.live_signal_id_seq to anon, authenticated;

-- الإشارة نفسها: صف واحد لكل تغيير، والقديم بيتشال عشان الجدول يفضل صغير.
create or replace function mawzafin.tap_live()
returns trigger language plpgsql security definer set search_path = mawzafin as $$
begin
  insert into mawzafin.live_signal (table_name) values (tg_table_name);
  delete from mawzafin.live_signal
   where id <= (select max(s.id) - 100 from mawzafin.live_signal s);
  return null;
end $$;

do $$
declare t text;
begin
  foreach t in array array['chat_messages','shops','offers','reviews','review_helpful','rides','ride_messages','ride_members','people','complaints','suggestions','shop_photos','asks','ask_messages','settings']
  loop
    if to_regclass('mawzafin.' || t) is not null then
      execute format('drop trigger if exists tap_live on mawzafin.%I', t);
      execute format('create trigger tap_live after insert or update or delete on mawzafin.%I for each statement execute function mawzafin.tap_live()', t);
    end if;
  end loop;
end $$;

-- Realtime على جدول الإشارة بس.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    begin
      alter publication supabase_realtime add table mawzafin.live_signal;
    exception when duplicate_object then null;
    end;
  else
    create publication supabase_realtime for table mawzafin.live_signal;
  end if;
end $$;

notify pgrst, 'reload schema';

select jsonb_build_object(
  'signal_table', to_regclass('mawzafin.live_signal') is not null,
  'triggers', (select count(*) from pg_trigger tg join pg_class c on c.oid = tg.tgrelid join pg_namespace n on n.oid = c.relnamespace where n.nspname='mawzafin' and tg.tgname='tap_live'),
  'in_publication', (select exists(select 1 from pg_publication_tables pt where pt.schemaname='mawzafin' and pt.tablename='live_signal')),
  'anon_select', (select has_table_privilege('anon','mawzafin.live_signal','select'))
) as v59;
