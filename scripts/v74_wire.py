import io
import os
import sys

SQL = r'''-- v74: تعليقات على كل عناصر «خدمات الجيران»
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
'''

COMPONENT = '''function NbComments({ kind, itemId, count, ctx, onChanged }: {
    kind: string;
    itemId: string;
    count: number;
    ctx: Ctx;
    onChanged: () => void;
}) {
    const [open, setOpen] = useState(false);
    const [items, setItems] = useState<NbComment[] | null>(null);
    const [text, setText] = useState('');
    const [loading, setLoading] = useState(false);
    const [sending, setSending] = useState(false);
    const [failed, setFailed] = useState(false);
    const [total, setTotal] = useState(count);

    useEffect(() => { setTotal(count); }, [count]);

    const fetchComments = () => {
        setLoading(true);
        nbComments(kind, itemId)
            .then((result) => {
                const list = result && Array.isArray(result.comments) ? result.comments : [];
                setItems(list);
                setTotal(list.length);
                setFailed(false);
            })
            .catch(() => setFailed(true))
            .finally(() => setLoading(false));
    };

    const toggle = () => {
        if (open) { setOpen(false); return; }
        setOpen(true);
        setItems(null);
        fetchComments();
    };

    const send = () => {
        const body = text.trim();
        if (!body || sending) return;
        setSending(true);
        nbComment(kind, itemId, body)
            .then(() => {
                setText('');
                fetchComments();
                onChanged();
            })
            .catch(() => ctx.toast('مش عارفين نبعت التعليق دلوقتي، جرّب تاني'))
            .finally(() => setSending(false));
    };

    const remove = (id: string) => {
        nbCommentDelete(id)
            .then(() => { fetchComments(); onChanged(); })
            .catch(() => ctx.toast('مش عارفين نمسح التعليق دلوقتي، جرّب تاني'));
    };

    return (
        <div className="nb-comments">
            <button type="button" className={open ? 'nb-comment-toggle is-open' : 'nb-comment-toggle'}
                aria-expanded={open} onClick={toggle}>
                <span>💬 تعليق{total > 0 ? ` (${total})` : ''}</span>
            </button>
            {open ? (
                <div className="nb-comment-box">
                    {loading && !items ? <p className="nb-comment-empty">بيلوّد التعليقات…</p> : null}
                    {failed && !items ? <p className="nb-comment-empty">مش عارفين نجيب التعليقات دلوقتي.</p> : null}
                    {items && items.length === 0 ? <p className="nb-comment-empty">لسه مفيش تعليقات. كن أول واحد يعلّق.</p> : null}
                    {items && items.length > 0 ? (
                        <ul className="nb-comment-list">
                            {items.map((comment) => (
                                <li key={comment.id}>
                                    <div className="nb-comment-head">
                                        <b>{comment.author}</b>
                                        <span className="nb-meta">{timeAgo(comment.created_at)}</span>
                                        {comment.can_delete ? (
                                            <button type="button" className="nb-comment-del" aria-label="امسح التعليق"
                                                onClick={() => remove(comment.id)}>
                                                <Icon name="trash" size={12} />
                                            </button>
                                        ) : null}
                                    </div>
                                    <p>{comment.body}</p>
                                </li>
                            ))}
                        </ul>
                    ) : null}
                    <div className="nb-comment-form">
                        <input className="mw-input nb-comment-input" value={text} maxLength={400}
                            placeholder="اكتب تعليق…" onChange={(event) => setText(event.target.value)}
                            onKeyDown={(event) => { if (event.key === 'Enter') send(); }} />
                        <button type="button" className="nb-btn is-primary" disabled={sending || !text.trim()} onClick={send}>
                            <Icon name="send" size={13} /><span>{sending ? 'بيبعت…' : 'يلا'}</span>
                        </button>
                    </div>
                </div>
            ) : null}
        </div>
    );
}

'''

CSS = '''
/* تعليقات خدمات الجيران (v74) */
.nb-comments { margin-top: 4px; border-top: 1px dashed var(--mw-line); padding-top: 6px; display: flex; flex-direction: column; gap: 6px; }
.nb-comment-toggle {
    align-self: flex-start; display: inline-flex; align-items: center; gap: 5px;
    border: 0; background: var(--mw-bg); color: var(--mw-ink-2);
    border-radius: 999px; padding: 5px 11px; font-size: 12px; font-weight: 700;
}
.nb-comment-toggle.is-open { background: var(--mw-coral-soft); color: #dd5636; }
.nb-comment-box { display: flex; flex-direction: column; gap: 6px; }
.nb-comment-empty { margin: 0; font-size: 11.5px; color: var(--mw-ink-3); }
.nb-comment-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 5px; }
.nb-comment-list li { background: var(--mw-bg); border-radius: 10px; padding: 6px 9px; display: flex; flex-direction: column; gap: 2px; }
.nb-comment-head { display: flex; align-items: center; gap: 6px; }
.nb-comment-head b { font-size: 11.5px; color: var(--mw-ink); }
.nb-comment-head .nb-meta { margin: 0; }
.nb-comment-del { margin-inline-start: auto; border: 0; background: none; color: var(--mw-ink-3); padding: 2px; display: grid; place-items: center; }
.nb-comment-list p { margin: 0; font-size: 12.5px; color: var(--mw-ink); line-height: 1.5; white-space: pre-wrap; word-break: break-word; }
.nb-comment-form { display: flex; align-items: center; gap: 6px; }
.nb-comment-input { flex: 1; min-width: 0; font-size: 12.5px; padding: 7px 10px; }
'''


def need(cond, label):
    if not cond:
        print('MISSING anchor:', label)
        sys.exit(2)


path = 'app/src/cases.tsx'
text = io.open(path, encoding='utf-8').read()

if 'comments_count' not in text:
    need(text.count('mine: boolean; name: string') == 9, 'mine: boolean; name: string x9')
    text = text.replace('mine: boolean; name: string', 'mine: boolean; name: string; comments_count?: number')

if 'export type NbComment' not in text:
    anchor = 'export type ReviewParty = {'
    need(anchor in text, 'ReviewParty')
    text = text.replace(
        anchor,
        'export type NbComment = { id: string; author: string; body: string; created_at: string; mine: boolean; can_delete: boolean };\n\n' + anchor,
        1,
    )

if 'nbCommentDelete' not in text:
    anchor = (
        "export const nbAct = (kind: string, id: string, action: string, note = '') =>\n"
        "    nbRpc<{ ok: boolean }>('nb_act', { p_kind: kind, p_id: id, p_action: action, p_note: note });\n"
    )
    need(anchor in text, 'nbAct export')
    text = text.replace(
        anchor,
        anchor
        + "export const nbComment = (kind: string, itemId: string, body: string) =>\n"
        + "    nbRpc<{ ok: boolean; id: string }>('nb_comment', { p_kind: kind, p_item_id: itemId, p_body: body });\n"
        + "export const nbComments = (kind: string, itemId: string) =>\n"
        + "    nbRpc<{ comments: NbComment[] }>('nb_comments', { p_kind: kind, p_item_id: itemId });\n"
        + "export const nbCommentDelete = (id: string) =>\n"
        + "    nbRpc<{ ok: boolean }>('nb_comment_del', { p_id: id });\n",
        1,
    )

if 'function NbComments' not in text:
    anchor = "function CallBtn({ phone, label = 'اتصل' }"
    need(anchor in text, 'CallBtn')
    text = text.replace(anchor, COMPONENT + anchor, 1)

if '<NbComments ' not in text:
    marks = [
        ('renderAlerts', 'renderGroups', 'alert'),
        ('renderGroups', 'renderTrips', 'group'),
        ('renderTrips', 'renderOffers', 'trip'),
        ('renderOffers', 'renderQueue', 'offer'),
        ('renderQueue', 'renderJobs', 'queue'),
        ('renderJobs', 'renderLost', 'job'),
        ('renderLost', 'renderEvents', 'lost'),
        ('renderEvents', 'renderCare', 'event'),
        ('renderCare', 'renderVerified', 'care'),
    ]
    pat = '\n                            </li>\n                        ))}'
    for start_m, end_m, kind in reversed(marks):
        a = text.index('const ' + start_m + ' = ()')
        b = text.index('const ' + end_m + ' = ()', a + 1)
        region = text[a:b]
        need(pat in region, 'card end in ' + start_m)
        at = region.index(pat)
        insert = (
            '\n                                <NbComments kind="%s" itemId={item.id} count={item.comments_count ?? 0} ctx={ctx} onChanged={load} />' % kind
        ) + pat
        region = region[:at] + insert + region[at + len(pat):]
        text = text[:a] + region + text[b:]

io.open(path, 'w', encoding='utf-8').write(text)
print('wrote', path, len(text))

css_path = 'app/src/cases.css'
css = io.open(css_path, encoding='utf-8').read()
if '.nb-comments' not in css:
    css = css.rstrip('\n') + '\n' + CSS
    io.open(css_path, 'w', encoding='utf-8').write(css)
    print('wrote', css_path, len(css))
else:
    print('already', css_path)

os.makedirs('supabase', exist_ok=True)
io.open('supabase/migrate-v74.sql', 'w', encoding='utf-8').write(SQL)
print('wrote supabase/migrate-v74.sql')
