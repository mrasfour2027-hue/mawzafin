import io
import os
import sys

SQL = r'''-- v75: إشعار ودفع (push) لرسايل الدعم من صاحب التطبيق للشخص
-- 1) notifications(p_token) بقى فيها بند kind='support' للرسايل اللي من المالك ولسه الشخص مشافها
-- 2) push trigger على support_messages (after insert when from_owner) بينبّه الشخص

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
    select 'dm', d.id, null::text, max(m.created_at),
      case when count(*) = 1 then 'رسالة خاصة جديدة' else 'رسائل خاصة جديدة (' || count(*) || ')' end
    from mawzafin.chat_dm_messages m
    join mawzafin.chat_dms d on d.id = m.dm_id
    where (d.a = pid or d.b = pid) and m.from_person is distinct from pid
      and m.deleted_at is null and m.created_at > now() - interval '24 hours'
    group by d.id
    union all
    select 'shop_review', rv.id, s.id, rv.created_at, 'تقييم جديد على محلك: ' || s.name
    from mawzafin.reviews rv join mawzafin.shops s on s.id = rv.shop_id
    where (s.created_by = pid or s.owner_person = pid) and rv.person_id is distinct from pid
    union all
    select 'review_reply', rv.id, rv.shop_id, coalesce(rv.replied_at, rv.created_at), 'رد جديد على تقييمك'
    from mawzafin.reviews rv where rv.person_id = pid and rv.reply is not null
    union all
    select 'ask_new', t.id, t.shop_id, max(m.created_at), 'سؤال جديد على محلك: ' || coalesce(s.name, '')
    from mawzafin.shop_threads t join mawzafin.shops s on s.id = t.shop_id join mawzafin.shop_messages m on m.thread_id = t.id
    where (s.created_by = pid or s.owner_person = pid) and not m.from_owner and not m.seen_by_owner and m.deleted_at is null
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
    union all
    select 'support', null::text, null::text, max(m.created_at),
      case when count(*) = 1 then 'رسالة جديدة من إدارة التطبيق' else 'رسائل جديدة من إدارة التطبيق (' || count(*) || ')' end
    from mawzafin.support_messages m
    where m.person_id = pid and m.from_owner and not m.seen_by_person
    having count(*) > 0
  ), recent as (select * from items order by at desc limit 25)
  select coalesce(jsonb_agg(jsonb_build_object('kind', kind, 'ref', ref, 'shop', shop_id, 'at', at, 'title', title, 'unread', at > v_seen) order by at desc), '[]'::jsonb) into v_items from recent;
  select count(*) into v_unread from jsonb_array_elements(v_items) e where (e->>'unread')::boolean;
  return jsonb_build_object('items', v_items, 'unread', v_unread);
end
$function$;

CREATE OR REPLACE FUNCTION mawzafin.push_on_support()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'mawzafin'
AS $function$
declare v_tokens text[]; v_body text;
begin
  begin
    if not coalesce(new.from_owner, false) then return new; end if;
    select array_agg(distinct t.fcm_token) into v_tokens
      from mawzafin.push_tokens t join mawzafin.people p on p.id = t.person_id
     where t.person_id = new.person_id and p.last_seen > now() - interval '30 days';
    v_body := coalesce(nullif(btrim(coalesce(new.body, '')), ''), 'صورة');
    perform mawzafin.push_send(v_tokens, 'رسالة جديدة من إدارة التطبيق', left(v_body, 90), 'support');
  exception when others then
    null;
  end;
  return new;
end $function$;

DROP TRIGGER IF EXISTS push_support ON mawzafin.support_messages;
CREATE TRIGGER push_support AFTER INSERT ON mawzafin.support_messages FOR EACH ROW WHEN (new.from_owner) EXECUTE FUNCTION mawzafin.push_on_support();

grant execute on function mawzafin.notifications(text) to anon, authenticated, service_role;
'''


def need(cond, label):
    if not cond:
        print('MISSING anchor:', label)
        sys.exit(2)


# ---- App.tsx ----
path = 'app/src/App.tsx'
text = io.open(path, encoding='utf-8').read()

if "import { SupportScreen }" not in text:
    a = "import { Btn, Panel, Toast } from './ui';"
    need(a in text, 'ui import')
    text = text.replace(a, a + "\nimport { SupportScreen } from './support';", 1)

if "'cases', 'support']" not in text:
    a = "const screens: Screen[] = ["
    need(a in text, 'screens list')
    i = text.index(a)
    j = text.index('];', i)
    seg = text[i:j]
    need("'cases'" in seg, 'cases in screens')
    seg = seg.replace("'cases'", "'cases', 'support'", 1)
    text = text[:i] + seg + text[j:]

if "start.screen === 'support' ? 'account'" not in text:
    a = "            : start.screen === 'person' ? 'chat'\n                : null;"
    need(a in text, 'seedStack parent')
    text = text.replace(a, "            : start.screen === 'person' ? 'chat'\n                : start.screen === 'support' ? 'account'\n                    : null;", 1)

if "if (route === 'support')" not in text:
    a = "        if (route === 'inbox') { go('inbox'); return; }"
    need(a in text, 'go route inbox')
    text = text.replace(a, a + "\n        if (route === 'support') { go('support'); return; }", 1)

if "if (item.kind === 'support')" not in text:
    a = "        if (item.kind === 'chat') { go('chat'); return; }"
    need(a in text, 'openNotification chat')
    text = text.replace(a, a + "\n        if (item.kind === 'support') { go('support'); return; }", 1)

if "case 'support': return <SupportScreen" not in text:
    a = "            case 'account': return <AccountScreen ctx={ctx} />;"
    need(a in text, 'account case')
    text = text.replace(a, a + "\n            case 'support': return <SupportScreen ctx={ctx} />;", 1)

io.open(path, 'w', encoding='utf-8').write(text)
print('wrote', path, len(text))

# ---- store.ts ----
path = 'app/src/store.ts'
text = io.open(path, encoding='utf-8').read()
if "| 'support';" not in text:
    a = "| 'person' | 'personchat' | 'dm' | 'inbox' | 'cases';"
    need(a in text, 'Screen union')
    text = text.replace(a, "| 'person' | 'personchat' | 'dm' | 'inbox' | 'cases' | 'support';", 1)
io.open(path, 'w', encoding='utf-8').write(text)
print('wrote', path, len(text))

# ---- support.tsx ----
path = 'app/src/support.tsx'
text = io.open(path, encoding='utf-8').read()
if 'export function SupportScreen' not in text:
    add = """

/** شاشة الدعم لوحدها: بتفتح من الإشعار، وزر الرجوع بيرجّع للي قبلها. */
export function SupportScreen({ ctx }: { ctx: Ctx }) {
    return (
        <div className="mw-screen">
            <SupportPanel ctx={ctx} onClose={() => ctx.back()} />
        </div>
    );
}
"""
    text = text.rstrip('\n') + '\n' + add
io.open(path, 'w', encoding='utf-8').write(text)
print('wrote', path, len(text))

# ---- migration sql ----
os.makedirs('supabase', exist_ok=True)
io.open('supabase/migrate-v75.sql', 'w', encoding='utf-8').write(SQL)
print('wrote supabase/migrate-v75.sql', len(SQL))
