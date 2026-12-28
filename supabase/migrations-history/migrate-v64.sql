-- v64: «اسأل المحل» مجهول من ناحية صاحب المحل. صاحب المحل مش بيشوف اسم العميل خالص.
create or replace function mawzafin.ask_inbox(p_token text)
returns jsonb language plpgsql security definer set search_path = mawzafin as $$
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
end $$;
grant execute on function mawzafin.ask_inbox(text) to anon, authenticated;

notify pgrst, 'reload schema';

select jsonb_build_object(
  'has_people_join', pg_get_functiondef('mawzafin.ask_inbox(text)'::regprocedure) like '%join mawzafin.people%',
  'has_coalesce_name', pg_get_functiondef('mawzafin.ask_inbox(text)'::regprocedure) like '%coalesce(p.name%',
  'person_constant', pg_get_functiondef('mawzafin.ask_inbox(text)'::regprocedure) like '%''person'', ''جار''%'
) as v64;
