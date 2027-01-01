import io
import os

ROOT = os.environ.get('V87_ROOT', '')


def load(rel):
    return io.open(os.path.join(ROOT, rel), encoding='utf-8').read()


def save(rel, text):
    io.open(os.path.join(ROOT, rel), 'w', encoding='utf-8').write(text)


def sub(src, old, new, label):
    if new in src:
        return src
    assert old in src, 'missing: ' + label
    return src.replace(old, new, 1)


# ---------- app/src/owner.tsx: البحث في لوحة المالك يشتغل مع الكتابة وبالزر والـEnter ----------
path = 'app/src/owner.tsx'
src = load(path)

src = sub(src,
    "import React, { useEffect, useMemo, useState } from 'react';",
    "import React, { useEffect, useMemo, useRef, useState } from 'react';",
    'react import')

NEW_BLOCK = r"""/** شكل فضفاض: من غير مسافات ومن غير «ال» في أي مكان، عشان «عبد الرحمن» يلاقي «عبدالرحمن» */
function looseKey(value: string): string {
    return value.replace(/ /g, '').replace(/\u0627\u0644/g, '');
}

/** مطابقة نص البحث مع أي خانة (الاسم مثلًا): يرجع true لو فاضي أو فيه تطابق */
function matchesSearch(haystack: string, query: string): boolean {
    const want = nameKey(query);
    if (!want) return true;
    const key = nameKey(haystack);
    return key.includes(want) || looseKey(key).includes(looseKey(want));
}

/** مهلة قصيرة بين آخر حرف والفلترة عشان القايمة الكبيرة تفضل سريعة */
const SEARCH_DEBOUNCE_MS = 220;

/** خانة بحث موحّدة: بتفلتر لوحدها وإنت بتكتب، وفيها زر العدسة والـEnter بيطبّقوا فورًا */
function OwnerSearch({ value, onChange, onApply, inputRef, placeholder, label }: {
    value: string;
    onChange: (next: string) => void;
    onApply: () => void;
    inputRef: React.RefObject<HTMLInputElement>;
    placeholder: string;
    label: string;
}) {
    return (
        <form className="mw-search" role="search"
            onSubmit={(event) => { event.preventDefault(); onApply(); }}>
            <button type="submit" className="mw-search-go" aria-label={label}>
                <Icon name="search" size={19} />
            </button>
            <input ref={inputRef} value={value} onChange={(event) => onChange(event.target.value)}
                placeholder={placeholder} aria-label={label} inputMode="search" enterKeyHint="search"
                autoComplete="off" autoCorrect="off" spellCheck={false} />
            {value ? (
                <button type="button" className="mw-search-clear" aria-label="مسح البحث"
                    onClick={() => { onChange(''); inputRef.current?.focus(); }}>×</button>
            ) : null}
        </form>
    );
}

function whenLabel(iso: string) {
    const at = new Date(iso);
    if (Number.isNaN(at.getTime())) return '';
    const diff = Date.now() - at.getTime();
    const minutes = Math.round(diff / 60000);
    if (minutes < 1) return 'دلوقتي';
    if (minutes < 60) return `من ${minutes} دقيقة`;
    const hours = Math.round(minutes / 60);
    if (hours < 24) return `من ${hours} ساعة`;
    const days = Math.round(hours / 24);
    if (days < 30) return `من ${days} يوم`;
    return at.toLocaleDateString('ar-EG', { day: 'numeric', month: 'long', year: 'numeric' });
}

/** The owner-only strip on the home screen: the registered count, and the way into the list. */
export function OwnerStrip({ count, onOpen }: { count: number; onOpen: () => void }) {
    return (
        <button type="button" className="mw-owner-strip" onClick={onOpen}>
            <Icon name="shield" size={16} />
            <span><b>{count}</b> مسجل · شوف القائمة</span>
        </button>
    );
}

export function OwnerPanel({ onClose, onPerson }: { onClose: () => void; onPerson: (id: string) => void }) {
    const [tab, setTab] = useState<'people' | 'inbox'>('inbox');
    const [people, setPeople] = useState<RegisteredPerson[] | null>(null);
    const [inbox, setInbox] = useState<{ suggestions: InboxItem[]; complaints: InboxItem[] } | null>(null);
    const [error, setError] = useState('');
    const [drafts, setDrafts] = useState<Record<string, string>>({});
    // الكتابة اللي في الخانة، والكلمة اللي الفلترة شغالة بيها فعلًا (بعد مهلة قصيرة)
    const [peopleInput, setPeopleInput] = useState('');
    const [query, setQuery] = useState('');
    const [inboxInput, setInboxInput] = useState('');
    const [inboxQuery, setInboxQuery] = useState('');
    const [sending, setSending] = useState('');
    const peopleBox = useRef<HTMLInputElement>(null);
    const inboxBox = useRef<HTMLInputElement>(null);

    useEffect(() => {
        if (!peopleInput.trim()) { setQuery(''); return undefined; }
        const timer = window.setTimeout(() => setQuery(peopleInput), SEARCH_DEBOUNCE_MS);
        return () => window.clearTimeout(timer);
    }, [peopleInput]);

    useEffect(() => {
        if (!inboxInput.trim()) { setInboxQuery(''); return undefined; }
        const timer = window.setTimeout(() => setInboxQuery(inboxInput), SEARCH_DEBOUNCE_MS);
        return () => window.clearTimeout(timer);
    }, [inboxInput]);

    const shown = useMemo(() => {
        const list = people ?? [];
        if (!query.trim()) return list;
        return list.filter((person) => matchesSearch(person.name, query));
    }, [people, query]);

    const load = async () => {
        setError('');
        try {
            const [list, box] = await Promise.all([fetchRegistered(), fetchOwnerInbox()]);
            setPeople(list);
            setInbox(box);
        } catch (problem) {
            setError('مش قادرين نجيب البيانات دلوقتي. جرّب تفتح تاني.');
        }
    };

    useEffect(() => { void load(); }, []);

    const reply = async (item: InboxItem) => {
        const text = (drafts[item.id] || '').trim();
        if (!text) return;
        setSending(item.id);
        try {
            await ownerReply(item.kind, item.id, text);
            setDrafts((current) => ({ ...current, [item.id]: '' }));
            await load();
        } catch (problem) {
            setError('الرد مااتبعتش. جرّب تاني.');
        } finally {
            setSending('');
        }
    };

    const items = inbox ? [...inbox.suggestions, ...inbox.complaints].sort((a, b) => (a.created_at < b.created_at ? 1 : -1)) : [];
    const shownItems = useMemo(() => {
        if (!inboxQuery.trim()) return items;
        return items.filter((item) => matchesSearch(
            [item.name || '', item.body || '', item.reason || '', item.kind === 'suggestion' ? 'اقتراح' : 'شكوى'].join(' '),
            inboxQuery,
        ));
    }, [inbox, inboxQuery]);

    const changePeople = (next: string) => {
        setPeopleInput(next);
        if (!next.trim()) setQuery('');
    };

    const applyPeople = () => {
        setQuery(peopleInput);
        // فاضي؟ نركّز الخانة عشان يكتب. فيه كلام؟ نقفل الكيبورد عشان النتايج تبان.
        if (!peopleInput.trim()) { peopleBox.current?.focus(); return; }
        peopleBox.current?.blur();
    };

    const changeInbox = (next: string) => {
        setInboxInput(next);
        if (!next.trim()) setInboxQuery('');
    };

    const applyInbox = () => {
        setInboxQuery(inboxInput);
        if (!inboxInput.trim()) { inboxBox.current?.focus(); return; }
        inboxBox.current?.blur();
    };

    return (
        <Panel title="لوحة المالك" subtitle="المسجلين بالأرقام والرسايل اللي وصلتلك" onClose={onClose}>
            <div className="mw-chip-row">
                <button type="button" className={tab === 'inbox' ? 'mw-chip is-active' : 'mw-chip'} onClick={() => setTab('inbox')}>الرسايل</button>
                <button type="button" className={tab === 'people' ? 'mw-chip is-active' : 'mw-chip'} onClick={() => setTab('people')}>المسجلين</button>
            </div>

            {error ? <div className="mw-fail"><Icon name="warning" size={18} /><div><b>حصلت مشكلة</b><p>{error}</p></div></div> : null}

            {tab === 'people' ? (
                people === null ? <p className="mw-note">بيتحمّل…</p> : (
                    <>
                        <OwnerSearch value={peopleInput} onChange={changePeople} onApply={applyPeople}
                            inputRef={peopleBox} placeholder="ابحث بالاسم" label="بحث بالاسم في المسجلين" />
                        <p className="mw-note">
                            {query.trim()
                                ? <>ظهر <b>{shown.length}</b> من <b>{people.length}</b> مسجل · امسح البحث تشوف الكل</>
                                : <>إجمالي المسجلين: <b>{people.length}</b> · دوس على أي اسم تفتح صفحته ورقمه ورسايلك معاه</>}
                        </p>
                        {shown.length === 0 ? <p className="mw-note">مفيش حد بالاسم ده.</p> : null}
                        <ul className="mw-list">
                            {shown.map((person) => (
                                <li key={person.id || person.name} className="mw-owner-person">
                                    <button type="button" className="mw-owner-person-btn"
                                        onClick={() => { if (person.id) onPerson(person.id); }}>
                                        <span className="mw-owner-person-text">
                                            <b>{person.name}</b>
                                            <em>{whenLabel(person.created_at)}</em>
                                        </span>
                                        <Icon name="chevron" size={16} className="mw-flip" />
                                    </button>
                                </li>
                            ))}
                        </ul>
                    </>
                )
            ) : null}

            {tab === 'inbox' ? (
                inbox === null ? <p className="mw-note">بيتحمّل…</p> : (
                    <>
                        {items.length ? (
                            <OwnerSearch value={inboxInput} onChange={changeInbox} onApply={applyInbox}
                                inputRef={inboxBox} placeholder="ابحث بالاسم أو في الرسالة" label="بحث في الرسايل" />
                        ) : null}
                        {inboxQuery.trim() ? (
                            <p className="mw-note">ظهر <b>{shownItems.length}</b> من <b>{items.length}</b> رسالة · امسح البحث تشوف الكل</p>
                        ) : null}
                        {shownItems.length === 0 ? (
                            <p className="mw-note">{items.length === 0 ? 'مفيش رسايل جديدة.' : 'مفيش رسالة بالاسم أو الكلمة دي.'}</p>
                        ) : (
                            <ul className="mw-list">
                                {shownItems.map((item) => (
                                    <li key={`${item.kind}-${item.id}`} className="mw-owner-msg">
                                        <div className="mw-owner-msg-head">
                                            <b>{item.mine ? 'أنت' : (item.name || 'مجهول')}</b>
                                            <em>{item.kind === 'suggestion' ? 'اقتراح' : 'شكوى'} · {whenLabel(item.created_at)}</em>
                                        </div>
                                        {item.body ? <p>{item.body}</p> : null}
                                        {item.reason ? <p className="mw-muted">{item.reason}</p> : null}
                                        {item.reply ? (
                                            <div className="mw-owner-reply">
                                                <b>ردك</b>
                                                <p>{item.reply}</p>
                                            </div>
                                        ) : (
                                            <div className="mw-owner-reply-form">
                                                <input className="mw-input" value={drafts[item.id] || ''} placeholder="اكتب ردك…"
                                                    onChange={(event) => setDrafts((current) => ({ ...current, [item.id]: event.target.value }))} />
                                                <Btn small icon="send" onClick={() => reply(item)} disabled={sending === item.id || !(drafts[item.id] || '').trim()}>رد</Btn>
                                            </div>
                                        )}
                                    </li>
                                ))}
                            </ul>
                        )}
                    </>
                )
            ) : null}
        </Panel>
    );
}
"""

if 'function OwnerSearch(' not in src:
    head, sep, _tail = src.partition('export function OwnerPanel')
    assert sep, 'missing OwnerPanel'
    need_start = NEW_BLOCK.index('/** شكل فضفاض')
    # نحط الدوال المساعدة قبل whenLabel لو مش موجودة
    if 'function matchesSearch(' not in src:
        anchor = 'function whenLabel(iso: string) {'
        assert anchor in head, 'missing whenLabel'
        head = head.replace(anchor, NEW_BLOCK[need_start:NEW_BLOCK.index('function whenLabel(iso: string) {')] + anchor, 1)
    src = head + NEW_BLOCK[NEW_BLOCK.index('export function OwnerPanel'):]

save(path, src)

# ---------- app/src/market.tsx: البحث في «مستعمل» يفلتر لوحده مع الكتابة + الزر والـEnter ----------
path = 'app/src/market.tsx'
src = load(path)

src = sub(src,
    """    const [search, setSearch] = useState('');
    const [areaFilter, setAreaFilter] = useState('');
    const [category, setCategory] = useState('الكل');
    const [open, setOpen] = useState<MarketAd | null>(null);""",
    """    const [search, setSearch] = useState('');
    const [areaFilter, setAreaFilter] = useState('');
    const [category, setCategory] = useState('الكل');
    const [open, setOpen] = useState<MarketAd | null>(null);
    // أحدث طلب بحث هو اللي يظهر: طلب قديم رجع متأخر ما يلخبطش النتايج
    const searchSeq = useRef(0);
    const skipFirstSearchRun = useRef(true);""",
    'market state')

src = sub(src,
    """    const loadAds = async () => {
        const list = await fetchMarketAds(search.trim(), areaFilter.trim(), category === 'الكل' ? '' : category);
        if (list === null) { setError('مش قادرين نقرا الإعلانات دلوقتي، جرّب تاني.'); setAds([]); return; }
        setError('');
        setAds(list);
    };""",
    """    const loadAds = async () => {
        const seq = ++searchSeq.current;
        const list = await fetchMarketAds(search.trim(), areaFilter.trim(), category === 'الكل' ? '' : category);
        if (seq !== searchSeq.current) return;
        if (list === null) { setError('مش قادرين نقرا الإعلانات دلوقتي، جرّب تاني.'); setAds([]); return; }
        setError('');
        setAds(list);
    };""",
    'market loadAds')

src = sub(src,
    """    useEffect(() => { void loadAds(); void loadBadge(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);
    useEffect(() => { if (tab === 'mine') void loadMine(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [tab]);""",
    """    useEffect(() => { void loadAds(); void loadBadge(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);
    // البحث والفلترة بيشتغلوا لوحدهم وإنت بتكتب (مهلة قصيرة) — وزرار «بحث» والـEnter لسه شغالين
    useEffect(() => {
        if (skipFirstSearchRun.current) { skipFirstSearchRun.current = false; return undefined; }
        const timer = window.setTimeout(() => { void loadAds(); }, 320);
        return () => window.clearTimeout(timer);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [search, areaFilter, category]);
    useEffect(() => { if (tab === 'mine') void loadMine(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [tab]);""",
    'market effect')

src = sub(src,
    """                        <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="بتدور على إيه؟" aria-label="بحث في المستعمل" />""",
    """                        <input value={search} onChange={(event) => setSearch(event.target.value)}
                            onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); void loadAds(); (event.target as HTMLInputElement).blur(); } }}
                            placeholder="بتدور على إيه؟" aria-label="بحث في المستعمل" inputMode="search" enterKeyHint="search" />""",
    'market input')

save(path, src)

# ---------- app/src/style.css: زر العدسة والمسح شكلهم وحجمهم أحسن للمس ----------
path = 'app/src/style.css'
src = load(path)

src = sub(src,
    ".mw-search-icon { color: var(--mw-ink-3); flex: 0 0 auto; }",
    """.mw-search-icon { color: var(--mw-ink-3); flex: 0 0 auto; }
.mw-search-go { border: 0; background: none; color: var(--mw-ink-3); display: grid; place-items: center; flex: 0 0 auto; width: 34px; height: 34px; margin: 0 -4px; padding: 0; border-radius: 10px; cursor: pointer; -webkit-tap-highlight-color: transparent; }
.mw-search-go:active { background: rgba(15, 23, 42, 0.08); }""",
    'css go')

src = sub(src,
    ".mw-panel .mw-search input { font-size: 13.5px; }",
    """.mw-panel .mw-search { height: 44px; margin-bottom: 8px; }
.mw-panel .mw-search input { font-size: 13.5px; height: 40px; }
.mw-search input::-webkit-search-cancel-button, .mw-search input::-webkit-search-decoration { -webkit-appearance: none; display: none; }""",
    'css panel search')

src = sub(src,
    ".mw-search-clear { border: 0; background: none; color: var(--mw-ink-3); font-size: 18px; line-height: 1; padding: 0 2px; cursor: pointer; }",
    ".mw-search-clear { border: 0; background: none; color: var(--mw-ink-3); font-size: 20px; line-height: 1; padding: 0; width: 30px; height: 30px; display: grid; place-items: center; cursor: pointer; flex: 0 0 auto; }",
    'css clear')

src = sub(src,
    "html[data-theme='dark'] .mw-search-icon,\nhtml[data-theme='dark'] .mw-search-filter { color: #939dab; }",
    "html[data-theme='dark'] .mw-search-icon,\nhtml[data-theme='dark'] .mw-search-go,\nhtml[data-theme='dark'] .mw-search-filter { color: #939dab; }\nhtml[data-theme='dark'] .mw-search-go:active { background: rgba(255, 255, 255, 0.1); }",
    'css dark')

save(path, src)
print('v87 wired')
