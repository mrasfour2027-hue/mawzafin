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


# ---------- app/src/owner.tsx: Ø§Ù„Ø¨Ø­Ø« ÙÙŠ Ù„ÙˆØ­Ø© Ø§Ù„Ù…Ø§Ù„Ùƒ ÙŠØ´ØªØºÙ„ Ù…Ø¹ Ø§Ù„ÙƒØªØ§Ø¨Ø© ÙˆØ¨Ø§Ù„Ø²Ø± ÙˆØ§Ù„Ù€Enter ----------
path = 'app/src/owner.tsx'
src = load(path)

src = sub(src,
    "import React, { useEffect, useMemo, useState } from 'react';",
    "import React, { useEffect, useMemo, useRef, useState } from 'react';",
    'react import')

NEW_BLOCK = r"""/** Ø´ÙƒÙ„ ÙØ¶ÙØ§Ø¶: Ù…Ù† ØºÙŠØ± Ù…Ø³Ø§ÙØ§Øª ÙˆÙ…Ù† ØºÙŠØ± Â«Ø§Ù„Â» ÙÙŠ Ø£ÙŠ Ù…ÙƒØ§Ù†ØŒ Ø¹Ø´Ø§Ù† Â«Ø¹Ø¨Ø¯ Ø§Ù„Ø±Ø­Ù…Ù†Â» ÙŠÙ„Ø§Ù‚ÙŠ Â«Ø¹Ø¨Ø¯Ø§Ù„Ø±Ø­Ù…Ù†Â» */
function looseKey(value: string): string {
    return value.replace(/ /g, '').replace(/\u0627\u0644/g, '');
}

/** Ù…Ø·Ø§Ø¨Ù‚Ø© Ù†Øµ Ø§Ù„Ø¨Ø­Ø« Ù…Ø¹ Ø£ÙŠ Ø®Ø§Ù†Ø© (Ø§Ù„Ø§Ø³Ù… Ù…Ø«Ù„Ù‹Ø§): ÙŠØ±Ø¬Ø¹ true Ù„Ùˆ ÙØ§Ø¶ÙŠ Ø£Ùˆ ÙÙŠÙ‡ ØªØ·Ø§Ø¨Ù‚ */
function matchesSearch(haystack: string, query: string): boolean {
    const want = nameKey(query);
    if (!want) return true;
    const key = nameKey(haystack);
    return key.includes(want) || looseKey(key).includes(looseKey(want));
}

/** Ù…Ù‡Ù„Ø© Ù‚ØµÙŠØ±Ø© Ø¨ÙŠÙ† Ø¢Ø®Ø± Ø­Ø±Ù ÙˆØ§Ù„ÙÙ„ØªØ±Ø© Ø¹Ø´Ø§Ù† Ø§Ù„Ù‚Ø§ÙŠÙ…Ø© Ø§Ù„ÙƒØ¨ÙŠØ±Ø© ØªÙØ¶Ù„ Ø³Ø±ÙŠØ¹Ø© */
const SEARCH_DEBOUNCE_MS = 220;

/** Ø®Ø§Ù†Ø© Ø¨Ø­Ø« Ù…ÙˆØ­Ù‘Ø¯Ø©: Ø¨ØªÙÙ„ØªØ± Ù„ÙˆØ­Ø¯Ù‡Ø§ ÙˆØ¥Ù†Øª Ø¨ØªÙƒØªØ¨ØŒ ÙˆÙÙŠÙ‡Ø§ Ø²Ø± Ø§Ù„Ø¹Ø¯Ø³Ø© ÙˆØ§Ù„Ù€Enter Ø¨ÙŠØ·Ø¨Ù‘Ù‚ÙˆØ§ ÙÙˆØ±Ù‹Ø§ */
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
                <button type="button" className="mw-search-clear" aria-label="Ù…Ø³Ø­ Ø§Ù„Ø¨Ø­Ø«"
                    onClick={() => { onChange(''); inputRef.current?.focus(); }}>Ã—</button>
            ) : null}
        </form>
    );
}

function whenLabel(iso: string) {
    const at = new Date(iso);
    if (Number.isNaN(at.getTime())) return '';
    const diff = Date.now() - at.getTime();
    const minutes = Math.round(diff / 60000);
    if (minutes < 1) return 'Ø¯Ù„ÙˆÙ‚ØªÙŠ';
    if (minutes < 60) return `Ù…Ù† ${minutes} Ø¯Ù‚ÙŠÙ‚Ø©`;
    const hours = Math.round(minutes / 60);
    if (hours < 24) return `Ù…Ù† ${hours} Ø³Ø§Ø¹Ø©`;
    const days = Math.round(hours / 24);
    if (days < 30) return `Ù…Ù† ${days} ÙŠÙˆÙ…`;
    return at.toLocaleDateString('ar-EG', { day: 'numeric', month: 'long', year: 'numeric' });
}

/** The owner-only strip on the home screen: the registered count, and the way into the list. */
export function OwnerStrip({ count, onOpen }: { count: number; onOpen: () => void }) {
    return (
        <button type="button" className="mw-owner-strip" onClick={onOpen}>
            <Icon name="shield" size={16} />
            <span><b>{count}</b> Ù…Ø³Ø¬Ù„ Â· Ø´ÙˆÙ Ø§Ù„Ù‚Ø§Ø¦Ù…Ø©</span>
        </button>
    );
}

export function OwnerPanel({ onClose, onPerson }: { onClose: () => void; onPerson: (id: string) => void }) {
    const [tab, setTab] = useState<'people' | 'inbox'>('inbox');
    const [people, setPeople] = useState<RegisteredPerson[] | null>(null);
    const [inbox, setInbox] = useState<{ suggestions: InboxItem[]; complaints: InboxItem[] } | null>(null);
    const [error, setError] = useState('');
    const [drafts, setDrafts] = useState<Record<string, string>>({});
    // Ø§Ù„ÙƒØªØ§Ø¨Ø© Ø§Ù„Ù„ÙŠ ÙÙŠ Ø§Ù„Ø®Ø§Ù†Ø©ØŒ ÙˆØ§Ù„ÙƒÙ„Ù…Ø© Ø§Ù„Ù„ÙŠ Ø§Ù„ÙÙ„ØªØ±Ø© Ø´ØºØ§Ù„Ø© Ø¨ÙŠÙ‡Ø§ ÙØ¹Ù„Ù‹Ø§ (Ø¨Ø¹Ø¯ Ù…Ù‡Ù„Ø© Ù‚ØµÙŠØ±Ø©)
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
            setError('Ù…Ø´ Ù‚Ø§Ø¯Ø±ÙŠÙ† Ù†Ø¬ÙŠØ¨ Ø§Ù„Ø¨ÙŠØ§Ù†Ø§Øª Ø¯Ù„ÙˆÙ‚ØªÙŠ. Ø¬Ø±Ù‘Ø¨ ØªÙØªØ­ ØªØ§Ù†ÙŠ.');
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
            setError('Ø§Ù„Ø±Ø¯ Ù…Ø§Ø§ØªØ¨Ø¹ØªØ´. Ø¬Ø±Ù‘Ø¨ ØªØ§Ù†ÙŠ.');
        } finally {
            setSending('');
        }
    };

    const items = inbox ? [...inbox.suggestions, ...inbox.complaints].sort((a, b) => (a.created_at < b.created_at ? 1 : -1)) : [];
    const shownItems = useMemo(() => {
        if (!inboxQuery.trim()) return items;
        return items.filter((item) => matchesSearch(
            [item.name || '', item.body || '', item.reason || '', item.kind === 'suggestion' ? 'Ø§Ù‚ØªØ±Ø§Ø­' : 'Ø´ÙƒÙˆÙ‰'].join(' '),
            inboxQuery,
        ));
    }, [inbox, inboxQuery]);

    const changePeople = (next: string) => {
        setPeopleInput(next);
        if (!next.trim()) setQuery('');
    };

    const applyPeople = () => {
        setQuery(peopleInput);
        // ÙØ§Ø¶ÙŠØŸ Ù†Ø±ÙƒÙ‘Ø² Ø§Ù„Ø®Ø§Ù†Ø© Ø¹Ø´Ø§Ù† ÙŠÙƒØªØ¨. ÙÙŠÙ‡ ÙƒÙ„Ø§Ù…ØŸ Ù†Ù‚ÙÙ„ Ø§Ù„ÙƒÙŠØ¨ÙˆØ±Ø¯ Ø¹Ø´Ø§Ù† Ø§Ù„Ù†ØªØ§ÙŠØ¬ ØªØ¨Ø§Ù†.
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
        <Panel title="Ù„ÙˆØ­Ø© Ø§Ù„Ù…Ø§Ù„Ùƒ" subtitle="Ø§Ù„Ù…Ø³Ø¬Ù„ÙŠÙ† Ø¨Ø§Ù„Ø£Ø±Ù‚Ø§Ù… ÙˆØ§Ù„Ø±Ø³Ø§ÙŠÙ„ Ø§Ù„Ù„ÙŠ ÙˆØµÙ„ØªÙ„Ùƒ" onClose={onClose}>
            <div className="mw-chip-row">
                <button type="button" className={tab === 'inbox' ? 'mw-chip is-active' : 'mw-chip'} onClick={() => setTab('inbox')}>Ø§Ù„Ø±Ø³Ø§ÙŠÙ„</button>
                <button type="button" className={tab === 'people' ? 'mw-chip is-active' : 'mw-chip'} onClick={() => setTab('people')}>Ø§Ù„Ù…Ø³Ø¬Ù„ÙŠÙ†</button>
            </div>

            {error ? <div className="mw-fail"><Icon name="warning" size={18} /><div><b>Ø­ØµÙ„Øª Ù…Ø´ÙƒÙ„Ø©</b><p>{error}</p></div></div> : null}

            {tab === 'people' ? (
                people === null ? <p className="mw-note">Ø¨ÙŠØªØ­Ù…Ù‘Ù„â€¦</p> : (
                    <>
                        <OwnerSearch value={peopleInput} onChange={changePeople} onApply={applyPeople}
                            inputRef={peopleBox} placeholder="Ø§Ø¨Ø­Ø« Ø¨Ø§Ù„Ø§Ø³Ù…" label="Ø¨Ø­Ø« Ø¨Ø§Ù„Ø§Ø³Ù… ÙÙŠ Ø§Ù„Ù…Ø³Ø¬Ù„ÙŠÙ†" />
                        <p className="mw-note">
                            {query.trim()
                                ? <>Ø¸Ù‡Ø± <b>{shown.length}</b> Ù…Ù† <b>{people.length}</b> Ù…Ø³Ø¬Ù„ Â· Ø§Ù…Ø³Ø­ Ø§Ù„Ø¨Ø­Ø« ØªØ´ÙˆÙ Ø§Ù„ÙƒÙ„</>
                                : <>Ø¥Ø¬Ù…Ø§Ù„ÙŠ Ø§Ù„Ù…Ø³Ø¬Ù„ÙŠÙ†: <b>{people.length}</b> Â· Ø¯ÙˆØ³ Ø¹Ù„Ù‰ Ø£ÙŠ Ø§Ø³Ù… ØªÙØªØ­ ØµÙØ­ØªÙ‡ ÙˆØ±Ù‚Ù…Ù‡ ÙˆØ±Ø³Ø§ÙŠÙ„Ùƒ Ù…Ø¹Ø§Ù‡</>}
                        </p>
                        {shown.length === 0 ? <p className="mw-note">Ù…ÙÙŠØ´ Ø­Ø¯ Ø¨Ø§Ù„Ø§Ø³Ù… Ø¯Ù‡.</p> : null}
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
                inbox === null ? <p className="mw-note">Ø¨ÙŠØªØ­Ù…Ù‘Ù„â€¦</p> : (
                    <>
                        {items.length ? (
                            <OwnerSearch value={inboxInput} onChange={changeInbox} onApply={applyInbox}
                                inputRef={inboxBox} placeholder="Ø§Ø¨Ø­Ø« Ø¨Ø§Ù„Ø§Ø³Ù… Ø£Ùˆ ÙÙŠ Ø§Ù„Ø±Ø³Ø§Ù„Ø©" label="Ø¨Ø­Ø« ÙÙŠ Ø§Ù„Ø±Ø³Ø§ÙŠÙ„" />
                        ) : null}
                        {inboxQuery.trim() ? (
                            <p className="mw-note">Ø¸Ù‡Ø± <b>{shownItems.length}</b> Ù…Ù† <b>{items.length}</b> Ø±Ø³Ø§Ù„Ø© Â· Ø§Ù…Ø³Ø­ Ø§Ù„Ø¨Ø­Ø« ØªØ´ÙˆÙ Ø§Ù„ÙƒÙ„</p>
                        ) : null}
                        {shownItems.length === 0 ? (
                            <p className="mw-note">{items.length === 0 ? 'Ù…ÙÙŠØ´ Ø±Ø³Ø§ÙŠÙ„ Ø¬Ø¯ÙŠØ¯Ø©.' : 'Ù…ÙÙŠØ´ Ø±Ø³Ø§Ù„Ø© Ø¨Ø§Ù„Ø§Ø³Ù… Ø£Ùˆ Ø§Ù„ÙƒÙ„Ù…Ø© Ø¯ÙŠ.'}</p>
                        ) : (
                            <ul className="mw-list">
                                {shownItems.map((item) => (
                                    <li key={`${item.kind}-${item.id}`} className="mw-owner-msg">
                                        <div className="mw-owner-msg-head">
                                            <b>{item.mine ? 'Ø£Ù†Øª' : (item.name || 'Ù…Ø¬Ù‡ÙˆÙ„')}</b>
                                            <em>{item.kind === 'suggestion' ? 'Ø§Ù‚ØªØ±Ø§Ø­' : 'Ø´ÙƒÙˆÙ‰'} Â· {whenLabel(item.created_at)}</em>
                                        </div>
                                        {item.body ? <p>{item.body}</p> : null}
                                        {item.reason ? <p className="mw-muted">{item.reason}</p> : null}
                                        {item.reply ? (
                                            <div className="mw-owner-reply">
                                                <b>Ø±Ø¯Ùƒ</b>
                                                <p>{item.reply}</p>
                                            </div>
                                        ) : (
                                            <div className="mw-owner-reply-form">
                                                <input className="mw-input" value={drafts[item.id] || ''} placeholder="Ø§ÙƒØªØ¨ Ø±Ø¯Ùƒâ€¦"
                                                    onChange={(event) => setDrafts((current) => ({ ...current, [item.id]: event.target.value }))} />
                                                <Btn small icon="send" onClick={() => reply(item)} disabled={sending === item.id || !(drafts[item.id] || '').trim()}>Ø±Ø¯</Btn>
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
    need_start = NEW_BLOCK.index('/** Ø´ÙƒÙ„ ÙØ¶ÙØ§Ø¶')
    # Ù†Ø­Ø· Ø§Ù„Ø¯ÙˆØ§Ù„ Ø§Ù„Ù…Ø³Ø§Ø¹Ø¯Ø© Ù‚Ø¨Ù„ whenLabel Ù„Ùˆ Ù…Ø´ Ù…ÙˆØ¬ÙˆØ¯Ø©
    if 'function matchesSearch(' not in src:
        anchor = 'function whenLabel(iso: string) {'
        assert anchor in head, 'missing whenLabel'
        head = head.replace(anchor, NEW_BLOCK[need_start:NEW_BLOCK.index('function whenLabel(iso: string) {')] + anchor, 1)
    src = head + NEW_BLOCK[NEW_BLOCK.index('export function OwnerPanel'):]

save(path, src)

# ---------- app/src/market.tsx: Ø§Ù„Ø¨Ø­Ø« ÙÙŠ Â«Ù…Ø³ØªØ¹Ù…Ù„Â» ÙŠÙÙ„ØªØ± Ù„ÙˆØ­Ø¯Ù‡ Ù…Ø¹ Ø§Ù„ÙƒØªØ§Ø¨Ø© + Ø§Ù„Ø²Ø± ÙˆØ§Ù„Ù€Enter ----------
path = 'app/src/market.tsx'
src = load(path)

src = sub(src,
    """    const [search, setSearch] = useState('');
    const [areaFilter, setAreaFilter] = useState('');
    const [category, setCategory] = useState('Ø§Ù„ÙƒÙ„');
    const [open, setOpen] = useState<MarketAd | null>(null);""",
    """    const [search, setSearch] = useState('');
    const [areaFilter, setAreaFilter] = useState('');
    const [category, setCategory] = useState('Ø§Ù„ÙƒÙ„');
    const [open, setOpen] = useState<MarketAd | null>(null);
    // Ø£Ø­Ø¯Ø« Ø·Ù„Ø¨ Ø¨Ø­Ø« Ù‡Ùˆ Ø§Ù„Ù„ÙŠ ÙŠØ¸Ù‡Ø±: Ø·Ù„Ø¨ Ù‚Ø¯ÙŠÙ… Ø±Ø¬Ø¹ Ù…ØªØ£Ø®Ø± Ù…Ø§ ÙŠÙ„Ø®Ø¨Ø·Ø´ Ø§Ù„Ù†ØªØ§ÙŠØ¬
    const searchSeq = useRef(0);
    const skipFirstSearchRun = useRef(true);""",
    'market state')

src = sub(src,
    """    const loadAds = async () => {
        const list = await fetchMarketAds(search.trim(), areaFilter.trim(), category === 'Ø§Ù„ÙƒÙ„' ? '' : category);
        if (list === null) { setError('Ù…Ø´ Ù‚Ø§Ø¯Ø±ÙŠÙ† Ù†Ù‚Ø±Ø§ Ø§Ù„Ø¥Ø¹Ù„Ø§Ù†Ø§Øª Ø¯Ù„ÙˆÙ‚ØªÙŠØŒ Ø¬Ø±Ù‘Ø¨ ØªØ§Ù†ÙŠ.'); setAds([]); return; }
        setError('');
        setAds(list);
    };""",
    """    const loadAds = async () => {
        const seq = ++searchSeq.current;
        const list = await fetchMarketAds(search.trim(), areaFilter.trim(), category === 'Ø§Ù„ÙƒÙ„' ? '' : category);
        if (seq !== searchSeq.current) return;
        if (list === null) { setError('Ù…Ø´ Ù‚Ø§Ø¯Ø±ÙŠÙ† Ù†Ù‚Ø±Ø§ Ø§Ù„Ø¥Ø¹Ù„Ø§Ù†Ø§Øª Ø¯Ù„ÙˆÙ‚ØªÙŠØŒ Ø¬Ø±Ù‘Ø¨ ØªØ§Ù†ÙŠ.'); setAds([]); return; }
        setError('');
        setAds(list);
    };""",
    'market loadAds')

src = sub(src,
    """    useEffect(() => { void loadAds(); void loadBadge(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);
    useEffect(() => { if (tab === 'mine') void loadMine(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [tab]);""",
    """    useEffect(() => { void loadAds(); void loadBadge(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);
    // Ø§Ù„Ø¨Ø­Ø« ÙˆØ§Ù„ÙÙ„ØªØ±Ø© Ø¨ÙŠØ´ØªØºÙ„ÙˆØ§ Ù„ÙˆØ­Ø¯Ù‡Ù… ÙˆØ¥Ù†Øª Ø¨ØªÙƒØªØ¨ (Ù…Ù‡Ù„Ø© Ù‚ØµÙŠØ±Ø©) â€” ÙˆØ²Ø±Ø§Ø± Â«Ø¨Ø­Ø«Â» ÙˆØ§Ù„Ù€Enter Ù„Ø³Ù‡ Ø´ØºØ§Ù„ÙŠÙ†
    useEffect(() => {
        if (skipFirstSearchRun.current) { skipFirstSearchRun.current = false; return undefined; }
        const timer = window.setTimeout(() => { void loadAds(); }, 320);
        return () => window.clearTimeout(timer);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [search, areaFilter, category]);
    useEfffV7B‚‚’Óâ²–b‡F"ÓÓÒvÖ–æRr’fö–BÆöDÖ–æR‚“²ò¢W6Æ–çBÖF—6&ÆRÖæW‡BÖÆ–æR&V7BÖ†öö·2öW††W7F—fRÖFW2¢òÒÂ·F%Ò“²"""À¢vÖ&¶WBVffV7Br §7&2Ò7V"‡7&2À¢"""Æ–çWBfÇVS×·6V&6‡Òöä6†ævS×²†WfVçB’Óâ6WE6V&6‚†WfVçBçF&vWBçfÇVR—ÒÆ6V†öÆFW#Ò-ŠŠ­Šı˜‹‹˜M˜’Š]˜­˜}‰ò"&–ÖÆ&VÃÒ-ŠŠİŠ²˜˜¢Š}˜M˜]‹=Š­‹˜]˜B"óâ"""À¢"""Æ–çWBfÇVS×·6V&6‡Òöä6†ævS×²†WfVçB’Óâ6WE6V&6‚†WfVçBçF&vWBçfÇVR—Ğ¢öä¶W”F÷vã×²†WfVçB’Óâ²–b†WfVçBæ¶W’ÓÓÒtVçFW"r’²WfVçBç&WfVçDFVfVÇB‚“²fö–BÆöDG2‚“²†WfVçBçF&vWB2…DÔÄ–çWDVÆVÖVçB’æ&ÇW"‚“²Ò×Ğ¢Æ6V†öÆFW#Ò-ŠŠ­Šı˜‹‹˜M˜¢M˜­Š™ò"&–ÖÆ&VÃÒ-ŠŠİŠ²˜˜¢Š}˜M˜]‹=Š­‹˜]˜B"–çWDÖöFSÒ'6V&6‚"VçFW$¶W”†–çCÒ'6V&6‚"óâ"""À¢vÖ&¶WB–çWBr §6fR‡F‚Â7&2 ¢2ÒÒÒÒÒÒÒÒÒÒ÷7&2÷7G–ÆRæ773¢‹-‹Š}˜M‹Šı‹=Š’˜Š}˜M˜]‹=ŠÒ‹M˜=˜M˜}˜R˜ŠİŠÍ˜]˜}˜RŠ=Šİ‹=˜b˜M˜M˜]‹2ÒÒÒÒÒÒÒÒÒĞ§F‚Òv÷7&2÷7G–ÆRæ772p§7&2ÒÆöB‡F‚ §7&2Ò7V"‡7&2À¢"æ×r×6V&6‚Ö–6öâ²6öÆ÷#¢f"‚ÒÖ×rÖ–æ²Ó2“²fÆWƒ¢WFó²Ò"À¢"""æ×r×6V&6‚Ö–6öâ²6öÆ÷#¢f"‚ÒÖ×rÖ–æ²Ó2“²fÆWƒ¢WFó²Ğ¢æ×r×6V&6‚Övò²&÷&FW#¢²&6¶w&÷VæC¢æöæS²6öÆ÷#¢f"‚ÒÖ×rÖ–æ²Ó2“²F—7Æ“¢w&–C²Æ6RÖ—FV×3¢6VçFW#²fÆWƒ¢WFó²v–GFƒ¢3Gƒ²†V–v‡C¢3Gƒ²Ö&v–ã¢ÓGƒ²FF–æs¢²&÷&FW"×&F—W3¢ƒ²7W'6÷#¢ö–çFW#²×vV&¶—B×FÖ†–v†Æ–v‡BÖ6öÆ÷#¢G&ç7&VçC²Ğ¢æ×r×6V&6‚Övó¦7F—fR²&6¶w&÷VæC¢&v&ƒRÂ#2ÂC"Âã‚“²Ò"""À¢v772vòr §7&2Ò7V"‡7&2À¢"æ×r×æVÂæ×r×6V&6‚–çWB²föçB×6—¦S¢2ãWƒ²Ò"À¢"""æ×r×æVÂæ×r×6V&6‚²†V–v‡C¢CGƒ²Ö&v–âÖ&÷GFöÓ¢‡ƒ²Ğ¢æ×r×æVÂæ×r×6V&6‚–çWB²föçB×6—¦S¢2ãWƒ²†V–v‡C¢Cƒ²Ğ¢æ×r×6V&6‚–çWC£¢×vV&¶—B×6V&6‚Ö6æ6VÂÖ'WGFöâÂæ×r×6V&6‚–çWC£¢×vV&¶—B×6V&6‚ÖFV6÷&F–öâ²×vV&¶—BÖV&æ6S¢æöæS²F—7Æ“¢æöæS²Ò"""À¢v772æVÂ6V&6‚r §7&2Ò7V"‡7&2À¢"æ×r×6V&6‚Ö6ÆV"²&÷&FW#¢²&6¶w&÷VæC¢æöæS²6öÆ÷#¢f"‚ÒÖ×rÖ–æ²Ó2“²föçB×6—¦S¢‡ƒ²Æ–æRÖ†V–v‡C¢²FF–æs¢'ƒ²7W'6÷#¢ö–çFW#²Ò"À¢"æ×r×6V&6‚Ö6ÆV"²&÷&FW#¢²&6¶w&÷VæC¢æöæS²6öÆ÷#¢f"‚ÒÖ×rÖ–æ²Ó2“²föçB×6—¦S¢#ƒ²Æ–æRÖ†V–v‡C¢²FF–æs¢²v–GFƒ¢3ƒ²†V–v‡C¢3ƒ²F—7Æ“¢w&–C²Æ6RÖ—FV×3¢6VçFW#²7W'6÷#¢ö–çFW#²fÆWƒ¢WFó²Ò"À¢v7726ÆV"r §7&2Ò7V"‡7&2À¢&‡FÖÅ¶FF×F†VÖSÒvF&²uÒæ×r×6V&6‚Ö–6öâÅÆæ‡FÖÅ¶FF×F†VÖSÒvF&²uÒæ×r×6V&6‚Öf–ÇFW"²6öÆ÷#¢3“3–F#²Ò"À¢&‡FÖÅ¶FF×F†VÖSÒvF&²uÒæ×r×6V&6‚Ö–6öâÅÆæ‡FÖÅ¶FF×F†VÖSÒvF&²uÒæ×r×6V&6‚ÖvòÅÆæ‡FÖÅ¶FF×F†VÖSÒvF&²uÒæ×r×6V&6‚Öf–ÇFW"²6öÆ÷#¢3“3–F#²ÕÆæ‡FÖÅ¶FF×F†VÖSÒvF&²uÒæ×r×6V&6‚Övó¦7F—fR²&6¶w&÷VæC¢&v&ƒ#SRÂ#SRÂ#SRÂã“²Ò"À¢v772F&²r §6fR‡F‚Â7&2§&–çB‚wcƒrv—&VBr