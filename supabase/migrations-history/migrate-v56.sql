-- v56: a new offer on any shop reaches every phone that allowed notifications,
-- once per offer, and never the shop's own owner. Tapping it opens that shop.

create table if not exists mawzafin.push_sent (
  kind text not null,
  ref text not null,
  at timestamptz not null default now(),
  primary key (kind, ref)
);
alter table mawzafin.push_sent enable row level security;
revoke all on mawzafin.push_sent from anon, authenticated;

create or replace function mawzafin.push_on_offer()
returns trigger language plpgsql security definer set search_path = mawzafin as $$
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
end $$;

drop trigger if exists push_offer on mawzafin.offers;
create trigger push_offer after insert on mawzafin.offers
  for each row execute function mawzafin.push_on_offer();

notify pgrst, 'reload schema';
select 'v56 ready' as step;
